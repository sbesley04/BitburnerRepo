import { getAllServers } from "./getServers.js";

const CRACKERS = [
    ["BruteSSH.exe", (ns, s) => ns.brutessh(s)],
    ["FTPCrack.exe", (ns, s) => ns.ftpcrack(s)],
    ["relaySMTP.exe", (ns, s) => ns.relaysmtp(s)],
    ["HTTPWorm.exe", (ns, s) => ns.httpworm(s)],
    ["SQLInject.exe", (ns, s) => ns.sqlinject(s)],
];

/** Try to gain root on one server. Returns true if we have root afterwards. @param {NS} ns */
export function tryNuke(ns, server) {
    if (ns.hasRootAccess(server)) return true;
    const owned = CRACKERS.filter(([program]) => ns.fileExists(program, "home"));
    if (owned.length < ns.getServerNumPortsRequired(server)) return false;
    for (const [, crack] of owned) crack(ns, server);
    ns.nuke(server);
    ns.tprint(`Gained root access on ${server}`);
    return true;
}

/** Root every reachable server we can. Returns the list of rooted hosts. @param {NS} ns */
export function rootAll(ns) {
    return getAllServers(ns).filter(server => tryNuke(ns, server));
}

/** @param {NS} ns */
export async function main(ns) {
    while (true) {
        rootAll(ns);
        await ns.sleep(1000);
    }
}
