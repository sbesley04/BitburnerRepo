import { ascendAt, mainSkills, moneyGain, untrainedLevel, usefulRespect } from "./lib/gangMath.js";
import { affordable, log, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Runs your gang: recruits, trains, buys gear, ascends members, keeps the wanted
level down and takes territory. Works for combat and hacking gangs.

  run gangManager.js                    earn money once the gang is full
  run gangManager.js --focus respect    earn respect, which gives reputation

  --focus money           money or respect
  --reserve 1m            money to keep; gear costs at most a tenth of the rest
  --clash 0.6             fight for territory when you win at least this often
  --faction "Slum Snakes" gang to start if you do not have one yet`;

/** The game settles territory and power every 20 seconds of gang time. */
const TERRITORY_TICK = 20_000;
/** Members train until their skills before multipliers reach this... */
const TRAINED = 60;
/** ...and until ascending has made them this many times stronger. */
const HEAD_START = 4;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["focus", "money"], ["reserve", "1m"], ["clash", 0.6], ["faction", "Slum Snakes"]], HELP);
    if (!flags) return;
    const reserve = parseMoney(flags.reserve);
    if (!ns.gang.inGang() && !ns.gang.createGang(flags.faction)) {
        ns.tprint(`Could not start a gang with ${flags.faction}. You have to be a member, and outside BitNode 2 you need Source-File 2 and -54,000 karma (crime.js can earn it).`);
        return;
    }

    const isHacking = ns.gang.getGangInformation().isHacking;
    const tasks = ns.gang.getTaskNames().map((name) => ns.gang.getTaskStats(name)).filter((t) => (isHacking ? t.isHacking : t.isCombat));
    const gear = usefulGear(ns, isHacking);
    const clock = { sinceTick: 0, step: 2_000, rivalPower: 0 };
    let summary = "";

    while (true) {
        while (ns.gang.canRecruitMember()) {
            const name = `member-${Date.now().toString(36)}`;
            if (!ns.gang.recruitMember(name)) break;
            log(ns, `Recruited ${name}`);
        }

        const gang = ns.gang.getGangInformation();
        const rivals = Object.entries(ns.gang.getAllGangInformation()).filter(([name, g]) => name !== gang.faction && g.territory > 0);
        const winChance = Math.min(1, ...rivals.map(([name]) => ns.gang.getChanceToWinClash(name)));
        const fight = rivals.length > 0 && winChance >= flags.clash - (gang.territoryWarfareEngaged ? 0.05 : 0);
        if (fight !== gang.territoryWarfareEngaged) {
            ns.gang.setTerritoryWarfare(fight);
            log(ns, fight ? `Fighting for territory, winning at least ${ns.format.percent(winChance)}` : "Stopped fighting for territory");
        }

        // Power only counts what members are doing at the moment territory is
        // settled, so they earn money in between and switch just in time.
        const rivalPower = rivals.reduce((sum, [, g]) => sum + g.power, 0);
        if (rivalPower !== clock.rivalPower) clock.sinceTick = 0;
        clock.rivalPower = rivalPower;
        const showOfForce = rivals.length > 0 && winChance < 0.9 && clock.sinceTick + 1.5 * clock.step >= TERRITORY_TICK;

        // Augmentations survive ascending. Buy them first, because ascending
        // costs respect, and respect is what makes gear cheap.
        const members = ns.gang.getMemberNames().map((name) => ns.gang.getMemberInformation(name));
        for (const member of members) buyGear(ns, member, gear.permanent, reserve);

        const full = gang.respectForNextRecruit === Infinity;
        // Money suffers when the wanted level is high, so fix that first.
        const focus = full && gang.wantedPenalty > 0.95 ? flags.focus : "respect";
        for (const member of members) {
            if (ascend(ns, gang, member, full)) continue;
            buyGear(ns, member, gear.lostOnAscending, reserve);
            const task = pickTask({ gang, member, tasks, focus, showOfForce });
            if (task !== member.task) ns.gang.setMemberTask(member.name, task);
        }

        const next = `${members.length} members, ${ns.format.percent(gang.territory, 0)} territory, earning ${focus}`;
        if (next !== summary) log(ns, `${next}, ${money(ns, gang.moneyGainRate * 5)}/s`);
        summary = next;

        clock.step = await ns.gang.nextUpdate();
        clock.sinceTick += clock.step;
    }
}

function pickTask({ gang, member, tasks, focus, showOfForce }) {
    const training = gang.isHacking ? "Train Hacking" : "Train Combat";
    const ascended = average(mainSkills(gang), member, "_asc_mult");
    if (untrainedLevel(gang, member) < TRAINED || ascended < HEAD_START) return training;
    if (showOfForce) return "Territory Warfare";
    const gain = focus === "respect" ? usefulRespect : moneyGain;
    let best = { name: training, value: 0 };
    for (const task of tasks) {
        const value = gain(gang, member, task);
        if (value > best.value) best = { name: task.name, value };
    }
    return best.name;
}

/** Ascending resets a member's skills and gear but makes them stronger for good. */
function ascend(ns, gang, member, full) {
    const result = ns.gang.getAscensionResult(member.name);
    if (!result) return false;
    const skills = mainSkills(gang);
    const gain = average(skills, result);
    // Ascending also costs respect, which decides when the next member can join.
    const needed = full ? ascendAt(average(skills, member, "_asc_mult")) : 1.3;
    if (gain < needed) return false;
    if (!ns.gang.ascendMember(member.name)) return false;
    log(ns, `Ascended ${member.name}, x${gain.toFixed(2)} stronger`);
    return true;
}

function average(skills, stats, suffix = "") {
    return skills.reduce((sum, s) => sum + stats[s + suffix], 0) / skills.length;
}

/** Gear that helps this kind of gang, cheapest first. */
function usefulGear(ns, isHacking) {
    const wanted = mainSkills({ isHacking });
    const useful = ns.gang.getEquipmentNames().filter((name) => {
        const stats = ns.gang.getEquipmentStats(name);
        return wanted.some((s) => stats[s] > 1);
    }).sort((a, b) => ns.gang.getEquipmentCost(a) - ns.gang.getEquipmentCost(b));
    const isPermanent = (name) => ns.gang.getEquipmentType(name) === "Augmentation";
    return { permanent: useful.filter(isPermanent), lostOnAscending: useful.filter((name) => !isPermanent(name)) };
}

function buyGear(ns, member, names, reserve) {
    const owned = new Set([...member.upgrades, ...member.augmentations]);
    for (const name of names) {
        if (owned.has(name)) continue;
        if (!affordable(ns, ns.gang.getEquipmentCost(name), reserve)) return;
        ns.gang.purchaseEquipment(member.name, name);
    }
}
