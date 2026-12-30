import { HACK_RAM, incomePerThread, prepSeconds, worthwhile } from "./lib/batch.js";
import { hackTargets, prepare, rootAll, spread, targetProblem, waitFor, workerHosts } from "./lib/hacking.js";
import { log, money, parseArgs } from "./lib/util.js";

const HELP = `
Simple hacker for when RAM is short. Picks a server, fills it with money,
takes half, and repeats. Uses the RAM of every server you have rooted.
Move on to hwgwBatch.js once you have a few hundred GB.

  run justHacking.js              pick the best server
  run justHacking.js joesguns     hack this one

  --home-free 16    GB to leave free on home`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["home-free", 16]], HELP);
    if (!flags) return;
    const homeFree = flags["home-free"];
    const report = (text) => log(ns, text);

    rootAll(ns);
    const problem = flags._.length ? targetProblem(ns, String(flags._[0])) : "";
    if (problem) {
        ns.tprint(problem);
        return;
    }

    while (true) {
        rootAll(ns);
        const target = flags._[0] ?? pickTarget(ns, homeFree);
        if (!target) {
            log(ns, "Nothing to hack yet. Run nukeServers.js or raise your hacking level.");
            await ns.sleep(30_000);
            continue;
        }
        await prepare(ns, target, homeFree, report);

        const before = ns.getServerMoneyAvailable(target);
        const threads = Math.max(1, Math.floor(0.5 / ns.hackAnalyze(target)));
        const { pids } = spread(ns, "hack", workerHosts(ns, homeFree), threads, HACK_RAM, target);
        await waitFor(ns, pids);
        log(ns, `Took ${money(ns, before - ns.getServerMoneyAvailable(target))} from ${target}`);
        if (!pids.length) await ns.sleep(5_000);
    }
}

/** @param {NS} ns */
function pickTarget(ns, homeFree) {
    const freeRam = workerHosts(ns, homeFree).reduce((sum, h) => sum + h.free, 0);
    const value = (s) => worthwhile(incomePerThread(s), prepSeconds(s, freeRam));
    return hackTargets(ns).sort((a, b) => value(b) - value(a))[0]?.host;
}

export const autocomplete = (data) => data.servers;
