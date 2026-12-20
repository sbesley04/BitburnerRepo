import { getAllServers } from "./getServers.js";

const CRACKERS = [
    ["BruteSSH.exe", (ns, s) => ns.brutessh(s)],
    ["FTPCrack.exe", (ns, s) => ns.ftpcrack(s)],
    ["relaySMTP.exe", (ns, s) => ns.relaysmtp(s)],
    ["HTTPWorm.exe", (ns, s) => ns.httpworm(s)],
    ["SQLInject.exe", (ns, s) => ns.sqlinject(s)],
];

/** @param {NS} ns */
export async function main(ns) {
    while (true) {
        // Rescan each pass so newly reachable/purchased servers are picked up.
        const servers = getAllServers(ns);
        for (const server of servers) {
            if (ns.hasRootAccess(server)) continue;

            const portCount = ns.getServerNumPortsRequired(server);
            let portsOpened = 0;
            for (const [program, crack] of CRACKERS) {
                if (ns.fileExists(program, "home")) {
                    crack(ns, server);
                    portsOpened++;
                }
            }

            if (portsOpened >= portCount) {
                ns.nuke(server);
                ns.tprint(`Gained root access on ${server}`);
            }
        }
        await ns.sleep(1000);
    }
}
