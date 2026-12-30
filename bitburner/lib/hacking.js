import { getAllServers } from "../getServers.js";
import { estimate, GROW_RAM, GROW_SECURITY, WEAKEN_RAM, WEAKEN_SECURITY } from "./batch.js";
import { folder } from "./util.js";

/**
 * Opens every port it can and nukes what that unlocks.
 * @param {NS} ns
 * @returns {string[]} servers rooted just now
 */
export function rootAll(ns) {
    const gained = [];
    for (const host of getAllServers(ns)) {
        if (ns.hasRootAccess(host)) continue;
        // Each of these does nothing if you do not have the program.
        ns.brutessh(host);
        ns.ftpcrack(host);
        ns.relaysmtp(host);
        ns.httpworm(host);
        ns.sqlinject(host);
        if (ns.nuke(host)) gained.push(host);
    }
    return gained;
}

/**
 * Servers that can run workers, most free RAM first.
 * Hacknet servers are left out: running scripts on them lowers their hash rate.
 * @param {NS} ns
 * @param {number} homeFree GB to leave free on home (at most half of it)
 * @returns {{host: string, free: number}[]}
 */
export function workerHosts(ns, homeFree) {
    return getAllServers(ns)
        .filter((host) => ns.hasRootAccess(host) && !host.startsWith("hacknet-"))
        .map((host) => {
            const max = ns.getServerMaxRam(host);
            const keep = host === "home" ? Math.min(homeFree, max / 2) : 0;
            return { host, free: max - ns.getServerUsedRam(host) - keep };
        })
        .filter((h) => h.free >= 1.6)
        .sort((a, b) => b.free - a.free);
}

/** Path of a worker script, wherever this folder was put. */
export function workerPath(ns, name) {
    return `${folder(ns)}workers/${name}.js`;
}

/**
 * Starts a worker on another server, copying it there first.
 * @param {NS} ns
 * @returns {number} its process id, or 0 if it did not start
 */
export function startWorker(ns, name, host, threads, ...args) {
    const file = workerPath(ns, name);
    if (host !== "home") ns.scp(file, host, "home");
    return ns.exec(file, host, { threads, temporary: true }, ...args);
}

/**
 * Spreads threads over the hosts. Uses up `hosts[].free` as it goes.
 * @param {NS} ns
 * @returns {{pids: number[], started: number}}
 */
export function spread(ns, name, hosts, threads, ram, ...args) {
    const pids = [];
    let started = 0;
    for (const h of hosts) {
        const here = Math.min(threads - started, Math.floor(h.free / ram));
        if (here < 1) continue;
        const pid = startWorker(ns, name, h.host, here, ...args);
        if (!pid) continue;
        pids.push(pid);
        started += here;
        h.free -= here * ram;
    }
    return { pids, started };
}

/** @param {NS} ns */
export async function waitFor(ns, pids) {
    while (pids.some((pid) => ns.isRunning(pid))) await ns.sleep(100);
}

/**
 * Why workers cannot use the server that was asked for, or "" if they can.
 * Without this check they would fail and be started again without end.
 * @param {NS} ns
 * @param {string} host
 * @param {boolean} [hacks] whether it will be hacked, and not only grown and weakened
 */
export function targetProblem(ns, host, hacks = true) {
    if (!getAllServers(ns).includes(host)) return `There is no server called "${host}".`;
    if (host.startsWith("hacknet-") || !(ns.getServerMaxMoney(host) > 0)) return `${host} never holds money, so it is no use as a target.`;
    if (!ns.hasRootAccess(host)) return `You have no root access on ${host} yet. It may need more port programs.`;
    const level = ns.getServerRequiredHackingLevel(host);
    if (hacks && level > ns.getHackingLevel()) return `${host} needs hacking level ${level}, and yours is ${ns.getHackingLevel()}.`;
    return "";
}

/**
 * Servers you can hack now, with their stats at minimum security.
 * @param {NS} ns
 */
export function hackTargets(ns) {
    const level = ns.getHackingLevel();
    return getAllServers(ns)
        .filter((host) => host !== "home" && !host.startsWith("hacknet-") && ns.hasRootAccess(host))
        .map((host) => ({
            host,
            maxMoney: ns.getServerMaxMoney(host),
            minSecurity: ns.getServerMinSecurityLevel(host),
            required: ns.getServerRequiredHackingLevel(host),
            growth: ns.getServerGrowth(host),
            cash: ns.getServerMoneyAvailable(host),
            extraSecurity: ns.getServerSecurityLevel(host) - ns.getServerMinSecurityLevel(host),
        }))
        .filter((s) => s.maxMoney > 0 && s.required <= level)
        .map((s) => ({ ...s, ...estimate(s, level) }));
}

/**
 * Brings a server to minimum security and full money.
 * With `fill` off it only lowers security.
 * @param {NS} ns
 * @param {string} target
 * @param {number} homeFree
 * @param {(text: string) => void} report called once per round
 */
export async function prepare(ns, target, homeFree, report, fill = true) {
    const minSecurity = ns.getServerMinSecurityLevel(target);
    const maxMoney = fill ? ns.getServerMaxMoney(target) : 0;
    while (true) {
        const extra = ns.getServerSecurityLevel(target) - minSecurity;
        const cash = ns.getServerMoneyAvailable(target);
        if (extra < 0.01 && cash >= maxMoney) return;

        const filled = fill ? `, money ${((100 * cash) / maxMoney).toFixed(1)}%` : "";
        report(`Preparing ${target}: security +${extra.toFixed(2)}${filled}`);
        const hosts = workerHosts(ns, homeFree);
        const weakenTime = ns.getWeakenTime(target);
        const landAt = Date.now() + weakenTime + 200;
        const first = spread(ns, "weaken", hosts, Math.ceil(extra / WEAKEN_SECURITY), WEAKEN_RAM, target, landAt, weakenTime);
        const pids = first.pids;

        if (cash < maxMoney) {
            // Grow, with enough weakens landing just after to cancel it out.
            const room = hosts.reduce((sum, h) => sum + Math.floor(h.free / GROW_RAM), 0);
            const perWeaken = WEAKEN_SECURITY / GROW_SECURITY;
            const weakens = Math.ceil(room / (perWeaken + 1));
            const { growRate } = estimate({ maxMoney, minSecurity, required: 1, growth: ns.getServerGrowth(target) }, 1);
            const needed = Math.ceil(Math.log(maxMoney / Math.max(1, cash)) / growRate);
            const grows = Math.min(needed, room - weakens);
            const after = spread(ns, "weaken", hosts, Math.ceil(grows / perWeaken), WEAKEN_RAM, target, landAt + 200, weakenTime);
            const growing = spread(ns, "grow", hosts, grows, GROW_RAM, target, landAt + 100, weakenTime * 0.8);
            pids.push(...after.pids, ...growing.pids);
        }
        if (!pids.length) {
            report("No free RAM for workers. Waiting.");
            await ns.sleep(10_000);
        }
        await waitFor(ns, pids);
    }
}
