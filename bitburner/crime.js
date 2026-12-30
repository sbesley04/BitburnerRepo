import { bestCrime, crimeChance, GANG_KARMA } from "./lib/crimes.js";
import { log, money, parseArgs } from "./lib/util.js";

const HELP = `
Commits whichever crime pays best for your current skills, over and over.
Needs Source-File 4. It replaces whatever work you are doing, so do not run it
together with bladeburnerManager.js.

  run crime.js                  earn money
  run crime.js --for karma      lower karma until you can start a gang

  --for money    money or karma
  --focus        focus on the work, which is faster without Neuroreceptor`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["for", "money"], ["focus", false]], HELP);
    if (!flags) return;
    const goal = flags.for;
    if (goal !== "money" && goal !== "karma") {
        ns.tprint(`Cannot commit crimes for "${goal}". Use money or karma.`);
        return;
    }
    const { currentNode, ownedSF } = ns.getResetInfo();
    if (currentNode !== 4 && !ownedSF.has(4)) {
        ns.tprint("Scripts can only commit crimes in BitNode 4 or with Source-File 4.");
        return;
    }
    while (true) {
        const player = ns.getPlayer();
        if (goal === "karma" && player.karma <= GANG_KARMA) {
            ns.tprint("You have enough bad karma to start a gang. Run gangManager.js.");
            return;
        }
        const crime = bestCrime(player, goal);
        // A crime repeats by itself, and starting it again would lose progress.
        const work = ns.singularity.getCurrentWork();
        if (work?.type !== "CRIME" || work.crimeType !== crime.name) ns.singularity.commitCrime(crime.name, flags.focus);
        const chance = ns.format.percent(crimeChance(crime, player), 0);
        log(ns, `${crime.name} at about ${chance}. ${money(ns, player.money)}, karma ${ns.format.number(player.karma)}`);
        await ns.sleep(Math.max(30_000, crime.time * 1000));
    }
}
