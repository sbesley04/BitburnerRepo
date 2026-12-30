import { placeBatches, planBatch, prepSeconds, worthwhile } from "./lib/batch.js";
import { hackTargets, prepare, rootAll, startWorker, targetProblem, waitFor, workerHosts } from "./lib/hacking.js";
import { log, money, parseArgs } from "./lib/util.js";

const HELP = `
Batch hacker, the main money maker outside BitNode 9. Runs waves of
hack, weaken, grow, weaken that land in order, so the server stays full.
Uses the RAM of every server you have rooted.

  run hwgwBatch.js               pick the server that earns the most
  run hwgwBatch.js phantasy      batch this one

  --home-free 32    GB to leave free on home
  --gap 50          ms between landings; raise it if batches land out of order
  --max 300         most batches in one wave; lower it if the game stutters`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["home-free", 32], ["gap", 50], ["max", 300]], HELP);
    if (!flags) return;
    const homeFree = flags["home-free"];
    const { gap, max: maxBatches } = flags;
    const report = (text) => log(ns, text);

    rootAll(ns);
    const problem = flags._.length ? targetProblem(ns, String(flags._[0])) : "";
    if (problem) {
        ns.tprint(problem);
        return;
    }

    while (true) {
        rootAll(ns);
        const target = flags._[0] ?? pickTarget(ns, homeFree, gap, maxBatches);
        if (!target) {
            log(ns, "Nothing to hack yet, or no free RAM. Trying again in 30 seconds.");
            await ns.sleep(30_000);
            continue;
        }
        await prepare(ns, target, homeFree, report);

        const hosts = workerHosts(ns, homeFree);
        const weakenTime = ns.getWeakenTime(target);
        const plan = planBatch({
            maxMoney: ns.getServerMaxMoney(target),
            chance: ns.hackAnalyzeChance(target),
            hackPart: ns.hackAnalyze(target),
            growRate: 1 / ns.growthAnalyze(target, Math.E),
            weakenTime,
            freeRam: hosts.reduce((sum, h) => sum + h.free, 0),
            gap,
            maxBatches,
        });
        const jobs = plan ? placeBatches(plan, hosts) : [];
        if (!jobs.length) {
            log(ns, `Not enough RAM for one batch on ${target}. Try justHacking.js.`);
            await ns.sleep(30_000);
            continue;
        }
        // Fewer than planned may fit, because RAM is split over servers.
        const batches = Math.floor(jobs[jobs.length - 1].slot / 4) + 1;
        const earned = ns.getServerMaxMoney(target) * plan.steal * batches * ns.hackAnalyzeChance(target);
        log(ns, `${target}: ${batches} batches taking ${(plan.steal * 100).toFixed(1)}% each, about ${money(ns, earned)} in ${ns.format.time(weakenTime)}`);
        const pids = launchWave(ns, target, jobs, weakenTime, gap);
        if (!pids.length) {
            log(ns, "No worker started. Are the files in the workers folder on home?");
            await ns.sleep(5_000);
        }
        await waitFor(ns, pids);
    }
}

/** Starts every job now; each one waits so that it lands in its slot. */
function launchWave(ns, target, jobs, weakenTime, gap) {
    // Grow takes 80% as long as weaken and hack takes 25%.
    const duration = { weaken: weakenTime, grow: weakenTime * 0.8, hack: weakenTime * 0.25 };
    const firstLanding = Date.now() + weakenTime + 1000;
    const pids = [];
    for (const { job, host, threads, slot } of jobs) {
        pids.push(startWorker(ns, job, host, threads, target, firstLanding + slot * gap, duration[job]));
    }
    return pids.filter((pid) => pid > 0);
}

/** @param {NS} ns */
function pickTarget(ns, homeFree, gap, maxBatches) {
    const freeRam = workerHosts(ns, homeFree).reduce((sum, h) => sum + h.free, 0);
    let best = null;
    for (const server of hackTargets(ns)) {
        const plan = planBatch({ ...server, freeRam, gap, maxBatches });
        const value = plan ? worthwhile(plan.income, prepSeconds(server, freeRam)) : 0;
        if (value > (best?.value ?? 0)) best = { host: server.host, value };
    }
    return best?.host;
}

export const autocomplete = (data) => data.servers;
