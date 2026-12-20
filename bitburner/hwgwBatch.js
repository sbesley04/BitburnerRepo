import { getAllServers } from './getServers.js';

/** @param {NS} ns */
export async function main(ns) {
    while (true) {
        const servers = getAllServers(ns);
        ns.tprint(`Loaded ${servers.length} servers`);
        await ns.sleep(1000);
    }
}