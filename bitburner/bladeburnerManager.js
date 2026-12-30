import { log, parseArgs } from "./lib/util.js";

const HELP = `
Runs Bladeburner: joins, spends skill points, and picks the contract, operation
or black op that earns the most rank. Rests when stamina or health is low.
Starting an action stops any other work you are doing, unless you own
The Blade's Simulacrum.

  run bladeburnerManager.js

  --chance 0.5     lowest success chance to accept; levels are lowered to reach it
  --black 0.95     lowest success chance to accept for a black op
  --no-black       never start black ops`;

/**
 * How much more each skill may cost than Blade's Intuition and still be bought first.
 * Lower is better.
 */
const SKILLS = {
    "Overclock": 0.7,
    "Blade's Intuition": 1,
    "Digital Observer": 1,
    "Reaper": 1.2,
    "Evasive System": 1.2,
    "Cloak": 1.5,
    "Short-Circuit": 1.5,
    "Cyber's Edge": 3,
    "Hyperdrive": 3,
    "Tracer": 4,
    "Hands of Midas": 4,
    "Datamancer": 6,
};

const CITIES = ["Aevum", "Chongqing", "Sector-12", "New Tokyo", "Ishima", "Volhaven"];
const HOUR = 3_600_000;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["chance", 0.5], ["black", 0.95], ["no-black", false]], HELP);
    if (!flags) return;
    const bb = ns.bladeburner;
    if (!bb.inBladeburner() && !bb.joinBladeburnerDivision()) {
        ns.tprint("Could not join Bladeburner. You need Source-File 6 or 7 and 100 in strength, defense, dexterity and agility.");
        return;
    }

    // This script picks the levels. Hand that back to the game when it stops.
    const levelled = [
        ...bb.getContractNames().map((name) => ({ type: "Contracts", name })),
        // Raids wipe out the population that every other action depends on.
        ...bb.getOperationNames().filter((name) => name !== "Raid").map((name) => ({ type: "Operations", name })),
    ];
    const autoLevel = (on) => levelled.forEach(({ type, name }) => bb.setActionAutolevel(type, name, on));
    autoLevel(false);
    ns.atExit(() => autoLevel(true));

    const state = { resting: false, sinceMove: HOUR, finished: false };
    let current = {};
    while (true) {
        if (bb.getRank() >= 25) bb.joinBladeburnerFaction();
        spendPoints(ns);
        moveIfWorthIt(ns, state);

        const action = pickAction(ns, state, flags, levelled);
        const running = bb.getCurrentAction();
        // Actions repeat by themselves, and starting one again would lose progress.
        const same = running?.name === action.name && current.level === action.level;
        if (!same && !bb.startAction(action.type, action.name)) {
            log(ns, `Could not start ${action.name}`);
            await bb.nextUpdate();
            continue;
        }
        if (action.name !== current.name) log(ns, `${action.name}: ${action.why}. Rank ${ns.format.number(bb.getRank())}`);
        current = action;

        const time = bb.getActionTime(action.type, action.name);
        let passed = 0;
        while (passed < time) passed += await bb.nextUpdate();
        state.sinceMove += passed;
    }
}

/** @param {NS} ns */
function pickAction(ns, state, flags, levelled) {
    const bb = ns.bladeburner;
    const [stamina, maxStamina] = bb.getStamina();
    const { hp } = ns.getPlayer();
    const fresh = Math.min(stamina / maxStamina, hp.current / hp.max);
    // Below half stamina every action gets worse.
    if (fresh < 0.5) state.resting = true;
    if (fresh > 0.95) state.resting = false;
    if (state.resting) {
        return { type: "General", name: "Hyperbolic Regeneration Chamber", why: `resting at ${ns.format.percent(fresh, 0)}` };
    }

    const next = bb.getNextBlackOp();
    if (!next && !state.finished) {
        state.finished = true;
        ns.tprint("All black ops are done. You can finish this BitNode from the Bladeburner page.");
    }
    if (next && !flags["no-black"] && bb.getRank() >= next.rank) {
        const [low, high] = bb.getActionEstimatedSuccessChance("Black Operations", next.name);
        if (low >= flags.black) return { type: "Black Operations", name: next.name, why: `black op at ${ns.format.percent(low, 0)}` };
        // The range is this wide only while the population estimate is off.
        if (high >= flags.black && high - low > 0.01) return { type: "General", name: "Field Analysis", why: `checking the odds of ${next.name}` };
    }

    if (bb.getCityChaos(bb.getCity()) > 50) {
        return { type: "General", name: "Diplomacy", why: "too much chaos in this city" };
    }

    let best = null;
    let unsure = false;
    for (const { type, name } of levelled) {
        if (bb.getActionCountRemaining(type, name) < 1) continue;
        // Higher levels earn more but fail more. Take the highest that is safe enough.
        let level = bb.getActionMaxLevel(type, name) + 1;
        let low = 0;
        let high = 0;
        while (level > 1 && low < flags.chance) {
            bb.setActionLevel(type, name, --level);
            [low, high] = bb.getActionEstimatedSuccessChance(type, name);
        }
        if (low < flags.chance) {
            if (high >= flags.chance) unsure = true;
            continue;
        }
        const value = (bb.getActionRankGain(type, name) * low) / bb.getActionTime(type, name);
        if (!best || value > best.value) best = { type, name, level, value, why: `${ns.format.percent(low, 0)} chance` };
    }
    if (best) return best;
    if (unsure) return { type: "General", name: "Field Analysis", why: "population estimate is too rough" };
    return { type: "General", name: "Training", why: "nothing is likely enough to work yet" };
}

/** @param {NS} ns */
function spendPoints(ns) {
    const bb = ns.bladeburner;
    while (true) {
        const [name] = Object.keys(SKILLS).sort((a, b) => price(bb, a) - price(bb, b));
        if (bb.getSkillUpgradeCost(name) > bb.getSkillPoints() || !bb.upgradeSkill(name)) return;
        log(ns, `Upgraded ${name}`);
    }
}

const price = (bb, name) => bb.getSkillUpgradeCost(name) * SKILLS[name];

/** Goes where the most Synthoids are when this city runs low. At most once an hour, since estimates are rough. */
function moveIfWorthIt(ns, state) {
    const bb = ns.bladeburner;
    const here = bb.getCity();
    const people = bb.getCityEstimatedPopulation(here);
    if (state.sinceMove < HOUR || people > 1e9) return;
    const better = CITIES.filter((city) => bb.getCityChaos(city) <= 50)
        .sort((a, b) => bb.getCityEstimatedPopulation(b) - bb.getCityEstimatedPopulation(a))[0];
    if (!better || bb.getCityEstimatedPopulation(better) < 1.25 * people) return;
    if (bb.switchCity(better)) log(ns, `Moved to ${better}`);
    state.sinceMove = 0;
}
