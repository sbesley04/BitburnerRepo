import { getAllServers } from "./getServers.js";
import { GROW_RAM, WEAKEN_RAM } from "./lib/batch.js";
import { prepare, rootAll, spread, targetProblem, workerHosts } from "./lib/hacking.js";
import { log, parseArgs } from "./lib/util.js";

const HELP = `
Turns all your free RAM into hacking experience, with no money made.
Works at hacking level 1. Kill this script to stop all of its workers.

  run xpGrind.js                pick the server that gives the most
  run xpGrind.js --until 100    stop at hacking level 100

  --home-free 32    GB to leave free on home
  --until 0         hacking level to stop at (0 = never)`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["home-free", 32], ["until", 0]], HELP);
    if (!flags) return;
    rootAll(ns);
    const problem = flags._.length ? targetProblem(ns, String(flags._[0]), false) : "";
    if (problem) {
        ns.tprint(problem);
        return;
    }
    const target = flags._[0] ?? bestForExperience(ns);
    if (!target) {
        ns.tprint("You have no rooted server to train on. Run nukeServers.js first.");
        return;
    }
    await prepare(ns, target, flags["home-free"], (text) => log(ns, text), false);

    const pids = [];
    ns.atExit(() => pids.forEach((pid) => ns.kill(pid)));
    while (true) {
        const level = ns.getHackingLevel();
        if (flags.until && level >= flags.until) {
            ns.tprint(`Reached hacking level ${level}.`);
            return;
        }
        // One weaken thread cancels the security from ten grow threads, so the
        // server stays fast no matter how long this runs.
        const hosts = workerHosts(ns, flags["home-free"]);
        const room = hosts.reduce((sum, h) => sum + Math.floor(h.free / GROW_RAM), 0);
        const weakens = spread(ns, "weaken", hosts, Math.ceil(room / 11), WEAKEN_RAM, target, 0, 0, true);
        const grows = spread(ns, "grow", hosts, Infinity, GROW_RAM, target, 0, 0, true);
        pids.push(...weakens.pids, ...grows.pids);
        const threads = weakens.started + grows.started;
        if (threads) log(ns, `Added ${threads} threads on ${target}`);
        log(ns, `Hacking level ${level}`);
        rootAll(ns);
        await ns.sleep(30_000);
    }
}

/** Experience per second depends only on base security and how long a grow takes. */
function bestForExperience(ns) {
    const rate = (host) =>
        (3 + 0.3 * ns.getServerBaseSecurityLevel(host)) /
        (2.5 * ns.getServerRequiredHackingLevel(host) * ns.getServerMinSecurityLevel(host) + 500);
    return getAllServers(ns)
        .filter((host) => host !== "home" && !host.startsWith("hacknet-") && ns.hasRootAccess(host))
        .filter((host) => ns.getServerMaxMoney(host) > 0)
        .sort((a, b) => rate(b) - rate(a))[0];
}

export const autocomplete = (data) => data.servers;
