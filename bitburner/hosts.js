/** Shared helpers for spreading worker threads across rooted servers. */

/** Paths of the worker scripts, relative to the folder the calling script lives in. @param {NS} ns */
export function workerPaths(ns) {
    const dir = ns.getScriptName().replace(/[^/]*$/, "");
    return {
        hack: `${dir}workers/hack.js`,
        grow: `${dir}workers/grow.js`,
        weaken: `${dir}workers/weaken.js`,
    };
}

/**
 * Copy workers to every rooted host with RAM and return their free RAM, largest first.
 * @param {NS} ns
 * @returns {{host: string, freeRam: number}[]}
 */
export function ramHosts(ns, rooted, workers, homeReserve) {
    return rooted
        .filter(host => ns.getServerMaxRam(host) > 0)
        .map(host => {
            if (host !== "home") ns.scp(Object.values(workers), host, "home");
            const reserve = host === "home" ? homeReserve : 0;
            return { host, freeRam: ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - reserve };
        })
        .sort((a, b) => b.freeRam - a.freeRam);
}

/**
 * Spread up to `wanted` threads across hosts by free RAM (may return fewer). Pure.
 * @param {{host: string, freeRam: number}[]} hosts
 * @returns {{host: string, threads: number}[]}
 */
export function allocateThreads(hosts, scriptRam, wanted) {
    const plan = [];
    let remaining = wanted;
    for (const { host, freeRam } of hosts) {
        if (remaining <= 0) break;
        const threads = Math.min(remaining, Math.floor(freeRam / scriptRam));
        if (threads > 0) {
            plan.push({ host, threads });
            remaining -= threads;
        }
    }
    return plan;
}

/**
 * Place every job in full, or nothing. On success, subtracts the RAM used from
 * `hosts` and returns one plan per job; on failure leaves `hosts` untouched and
 * returns null. Pure apart from updating `hosts`.
 * @param {{host: string, freeRam: number}[]} hosts
 * @param {{ram: number, threads: number}[]} jobs
 */
export function placeAll(hosts, jobs) {
    const trial = hosts.map(h => ({ ...h }));
    const plans = [];
    for (const job of jobs) {
        const plan = allocateThreads(trial, job.ram, job.threads);
        if (plan.reduce((a, p) => a + p.threads, 0) < job.threads) return null;
        for (const { host, threads } of plan) trial.find(h => h.host === host).freeRam -= threads * job.ram;
        plans.push(plan);
    }
    trial.forEach((h, i) => { hosts[i].freeRam = h.freeRam; });
    return plans;
}
