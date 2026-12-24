import { getAllServers } from "./getServers.js";
import { SOLVERS } from "./contracts/solvers.js";

/**
 * Find and solve coding contracts on every reachable server.
 * Usage: run contracts.js [--loop]   (--loop re-scans every minute)
 * Unknown contract types are listed and left alone. Experimental solvers are
 * never used on a contract's last attempt, so they can't destroy a contract.
 * @param {NS} ns
 */
export async function main(ns) {
    const flags = ns.flags([["loop", false]]);
    ns.disableLog("ALL");
    const unknown = new Set();

    do {
        for (const host of getAllServers(ns)) {
            for (const file of ns.ls(host, ".cct")) {
                const type = ns.codingcontract.getContractType(file, host);
                const solver = SOLVERS[type];
                if (!solver) {
                    if (!unknown.has(type)) ns.tprint(`contracts: no solver for "${type}" (${host}/${file})`);
                    unknown.add(type);
                    continue;
                }
                if (solver.experimental && ns.codingcontract.getNumTriesRemaining(file, host) <= 1) {
                    ns.print(`Skipping ${type} on ${host}: last attempt, solver is experimental`);
                    continue;
                }
                const answer = solver.solve(ns.codingcontract.getData(file, host));
                const reward = ns.codingcontract.attempt(answer, file, host);
                if (reward) ns.tprint(`contracts: solved ${type} on ${host}: ${reward}`);
                else ns.tprint(`contracts: WRONG answer for ${type} on ${host}/${file}: ${JSON.stringify(answer)}`);
            }
        }
        if (flags.loop) await ns.sleep(60_000);
    } while (flags.loop);
}
