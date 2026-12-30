import { bestCrime, GANG_KARMA } from "./lib/crimes.js";
import { affordable, log, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Keeps every sleeve busy and buys them augmentations.
Each sleeve first gets rid of shock and synchronizes, then:
  in Bladeburner       helps you there
  short of karma       commits the crimes that lower it fastest
  otherwise            commits the crimes that pay best

  run sleeveManager.js
  run sleeveManager.js --job money    always do paying crimes

  --job auto       auto, money, karma or bladeburner
  --reserve 1m     money to keep; augmentations cost at most a tenth of the rest
  --no-augs        do not buy augmentations`;

/** What each sleeve does in Bladeburner. Later sleeves repeat the last one. */
const BLADEBURNER_JOBS = ["Diplomacy", "Field Analysis", "Infiltrate Synthoids"];

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["job", "auto"], ["reserve", "1m"], ["no-augs", false]], HELP);
    if (!flags) return;
    if (!["auto", "money", "karma", "bladeburner"].includes(flags.job)) {
        ns.tprint(`There is no job "${flags.job}". Use auto, money, karma or bladeburner.`);
        return;
    }
    const reserve = parseMoney(flags.reserve);
    let count;
    try {
        count = ns.sleeve.getNumSleeves();
    } catch {
        ns.tprint("Sleeves need BitNode 10 or Source-File 10.");
        return;
    }
    if (count === 0) {
        ns.tprint("You have no sleeves yet. Buy them from The Covenant in BitNode 10.");
        return;
    }

    const doing = Array(count).fill("");
    while (true) {
        for (let i = 0; i < count; i++) {
            const sleeve = ns.sleeve.getSleeve(i);
            // The game only sells augmentations to sleeves without shock.
            if (sleeve.shock === 0 && !flags["no-augs"]) buyAugs(ns, i, reserve);
            const job = pickJob(ns, sleeve, i, flags.job);
            if (job.name === doing[i] && ns.sleeve.getTask(i)) continue;
            const started = job.start();
            log(ns, started ? `Sleeve ${i}: ${job.name}` : `Sleeve ${i} could not start ${job.name}`);
            doing[i] = started ? job.name : "";
        }
        await ns.sleep(30_000);
    }
}

/** @param {NS} ns */
function pickJob(ns, sleeve, i, wanted) {
    if (sleeve.shock > 0) return { name: "Shock recovery", start: () => ns.sleeve.setToShockRecovery(i) };
    if (sleeve.sync < 100) return { name: "Synchronize", start: () => ns.sleeve.setToSynchronize(i) };

    let job = wanted;
    if (job === "auto") {
        const needsKarma = !ns.gang.inGang() && ns.getPlayer().karma > GANG_KARMA;
        if (ns.bladeburner.inBladeburner()) job = "bladeburner";
        else job = needsKarma ? "karma" : "money";
    }
    if (job === "bladeburner") {
        const name = BLADEBURNER_JOBS[Math.min(i, BLADEBURNER_JOBS.length - 1)];
        return { name, start: () => ns.sleeve.setToBladeburnerAction(i, name) };
    }
    const crime = bestCrime(sleeve, job);
    return { name: crime.name, start: () => ns.sleeve.setToCommitCrime(i, crime.name) };
}

/** @param {NS} ns */
function buyAugs(ns, i, reserve) {
    for (const { name, cost } of ns.sleeve.getSleevePurchasableAugs(i).sort((a, b) => a.cost - b.cost)) {
        if (!affordable(ns, cost, reserve)) return;
        if (ns.sleeve.purchaseSleeveAug(i, name)) log(ns, `Sleeve ${i}: bought ${name} for ${money(ns, cost)}`);
    }
}
