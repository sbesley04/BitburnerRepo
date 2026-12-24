import { rootAll } from "./nukeServers.js";
import { pickTarget } from "./targets.js";
import { STATUS_PORT } from "./ports.js";
import { allocateThreads, placeAll, ramHosts, workerPaths } from "./hosts.js";

/**
 * HWGW batcher. Each batch is four jobs timed to land `spacer` ms apart:
 *   Hack -> Weaken (undo hack's security) -> Grow (refill money) -> Weaken (undo grow's security)
 * so the target is back at max money / min security after every batch.
 *
 * Batches run in waves: launch as many batches as RAM allows until the first
 * one is about to land (all jobs are timed against the prepped state), wait
 * for the wave to finish, re-check the target is prepped, repeat.
 *
 * Usage: run hwgwBatch.js [--target X] [--hack 0.1] [--spacer 50] [--reserve 32]
 * Don't run it at the same time as manager.js: they would fight over the target.
 */

/**
 * Thread counts for one batch. Pure.
 * @param {object} p
 * @param {number} p.hackPerThread  fraction of money one hack thread steals (ns.hackAnalyze)
 * @param {number} p.hackFraction   fraction of money to steal per batch
 * @param {(multiplier: number) => number} p.growThreadsFor  threads to grow money by `multiplier` (ns.growthAnalyze)
 * @param {number} p.hackSec   security added per hack thread
 * @param {number} p.growSec   security added per grow thread
 * @param {number} p.weakenPerThread  security removed per weaken thread
 */
export function batchThreads({ hackPerThread, hackFraction, growThreadsFor, hackSec, growSec, weakenPerThread }) {
    if (!(hackPerThread > 0)) return null;
    const hack = Math.max(1, Math.floor(hackFraction / hackPerThread));
    const stolen = Math.min(0.99, hack * hackPerThread);
    const grow = Math.ceil(growThreadsFor(1 / (1 - stolen)) * 1.05); // 5% margin for rounding/level-ups
    return {
        hack,
        weaken1: Math.ceil((hack * hackSec) / weakenPerThread),
        grow,
        weaken2: Math.ceil((grow * growSec) / weakenPerThread),
    };
}

/**
 * Extra delay for each job so that, launched together, they land in order
 * H, W1, G, W2, each `spacer` ms apart, starting one weaken-time from now. Pure.
 */
export function batchDelays({ weakenTime, growTime, hackTime }, spacer) {
    return {
        hack: weakenTime - hackTime,
        weaken1: spacer,
        grow: weakenTime - growTime + 2 * spacer,
        weaken2: 3 * spacer,
    };
}

/** True when the target is at (essentially) min security and max money. Pure. */
export function isPrepped(server) {
    return server.hackDifficulty <= server.minDifficulty + 0.01 &&
        server.moneyAvailable >= server.moneyMax * 0.999;
}

/** @param {NS} ns */
function launch(ns, script, plan, target, delay, tag) {
    let threads = 0;
    for (const p of plan) {
        if (ns.exec(script, p.host, p.threads, target, delay, tag) !== 0) threads += p.threads;
    }
    return threads;
}

/** @param {NS} ns */
function timings(ns, target) {
    return {
        weakenTime: ns.getWeakenTime(target),
        growTime: ns.getGrowTime(target),
        hackTime: ns.getHackTime(target),
    };
}

/** One round of prep: weaken to min, grow to max, weaken again. Returns ms to wait. @param {NS} ns */
function prepRound(ns, target, hosts, workers, ram, spacer) {
    const s = ns.getServer(target);
    const weakenPerThread = ns.weakenAnalyze(1);
    const times = timings(ns, target);
    const delays = batchDelays(times, spacer);
    const tag = `prep-${Date.now()}`;

    const weaken1 = Math.ceil((s.hackDifficulty - s.minDifficulty) / weakenPerThread);
    const plan1 = allocateThreads(hosts, ram.weaken, weaken1);
    for (const { host, threads } of plan1) hosts.find(h => h.host === host).freeRam -= threads * ram.weaken;
    launch(ns, workers.weaken, plan1, target, 0, tag);

    if (s.moneyAvailable < s.moneyMax) {
        // Grow as much as RAM allows, with enough weaken to cancel the grow's security.
        let grow = Math.ceil(ns.growthAnalyze(target, s.moneyMax / Math.max(1, s.moneyAvailable)));
        while (grow > 0) {
            const weaken2 = Math.ceil((grow * ns.growthAnalyzeSecurity(1)) / weakenPerThread);
            const plans = placeAll(hosts, [{ ram: ram.grow, threads: grow }, { ram: ram.weaken, threads: weaken2 }]);
            if (plans) {
                launch(ns, workers.grow, plans[0], target, delays.grow, tag);
                launch(ns, workers.weaken, plans[1], target, delays.weaken2, tag);
                break;
            }
            grow = Math.floor(grow / 2);
        }
    }
    return times.weakenTime + 4 * spacer + 100;
}

/** @param {NS} ns */
export async function main(ns) {
    const flags = ns.flags([["target", ""], ["hack", 0.1], ["spacer", 50], ["reserve", 32]]);
    ns.disableLog("ALL");
    const workers = workerPaths(ns);
    const ram = {
        hack: ns.getScriptRam(workers.hack, "home"),
        grow: ns.getScriptRam(workers.grow, "home"),
        weaken: ns.getScriptRam(workers.weaken, "home"),
    };
    const spacer = flags.spacer;
    let wave = 0;

    while (true) {
        const rooted = rootAll(ns);
        const target = flags.target || pickTarget(ns);
        if (!target) {
            ns.print("No target rooted yet; waiting.");
            await ns.sleep(5000);
            continue;
        }
        const hosts = ramHosts(ns, rooted, workers, flags.reserve);

        if (!isPrepped(ns.getServer(target))) {
            publish(ns, { target, action: "prep", threads: 0 });
            ns.print(`Prepping ${target}`);
            await ns.sleep(prepRound(ns, target, hosts, workers, ram, spacer));
            continue;
        }

        const threads = batchThreads({
            hackPerThread: ns.hackAnalyze(target),
            hackFraction: flags.hack,
            growThreadsFor: m => ns.growthAnalyze(target, m),
            hackSec: ns.hackAnalyzeSecurity(1),
            growSec: ns.growthAnalyzeSecurity(1),
            weakenPerThread: ns.weakenAnalyze(1),
        });
        if (!threads) {
            ns.print(`Can't hack ${target} yet; waiting.`);
            await ns.sleep(5000);
            continue;
        }
        const jobs = [
            { ram: ram.hack, threads: threads.hack },
            { ram: ram.weaken, threads: threads.weaken1 },
            { ram: ram.grow, threads: threads.grow },
            { ram: ram.weaken, threads: threads.weaken2 },
        ];

        // Launch batches until RAM runs out or the first batch's hack is about to land.
        wave++;
        const start = Date.now();
        const firstLanding = start + ns.getWeakenTime(target);
        let batches = 0;
        let waveEnd = start;
        while (Date.now() + spacer * 4 < firstLanding) {
            const plans = placeAll(hosts, jobs);
            if (!plans) break;
            const times = timings(ns, target);
            const d = batchDelays(times, spacer);
            const tag = `w${wave}b${batches}`;
            launch(ns, workers.hack, plans[0], target, d.hack, tag);
            launch(ns, workers.weaken, plans[1], target, d.weaken1, tag);
            launch(ns, workers.grow, plans[2], target, d.grow, tag);
            launch(ns, workers.weaken, plans[3], target, d.weaken2, tag);
            batches++;
            waveEnd = Date.now() + times.weakenTime + 3 * spacer;
            await ns.sleep(spacer * 4);
        }

        const perBatch = jobs.reduce((a, j) => a + j.threads, 0);
        ns.print(`Wave ${wave}: ${batches} batches on ${target} (${perBatch} threads each)`);
        publish(ns, { target, action: `batch x${batches}`, threads: batches * perBatch });
        if (batches === 0) {
            ns.print("Not enough free RAM for one batch; try a smaller --hack fraction.");
            await ns.sleep(5000);
            continue;
        }
        await ns.sleep(Math.max(0, waveEnd - Date.now()) + 2 * spacer);
    }
}

/** @param {NS} ns */
function publish(ns, round) {
    ns.clearPort(STATUS_PORT);
    ns.writePort(STATUS_PORT, JSON.stringify({ ...round, at: Date.now() }));
}
