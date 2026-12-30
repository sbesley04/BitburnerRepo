import { getAllServers } from "./getServers.js";
import { knownTypes, solve } from "./lib/contracts.js";
import { log, parseArgs } from "./lib/util.js";

const HELP = `
Finds every coding contract on the network and solves it.
You do not need root access to the server it is on.

  run solveContracts.js            solve everything once
  run solveContracts.js --watch    keep running and check every 10 minutes

  --watch          keep looking for new contracts
  --minutes 10     how long to wait between checks`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["watch", false], ["minutes", 10]], HELP);
    if (!flags) return;

    // Types that got a wrong answer. They are left alone from then on, because
    // a contract deletes itself after too many wrong tries.
    const skip = new Set();

    do {
        const { solved, left } = await solveAll(ns, skip);
        if (solved || !flags.watch) ns.tprint(`Solved ${solved}. Left alone: ${left}. Rewards are in the log.`);
        if (flags.watch) await ns.sleep(Math.max(1, flags.minutes) * 60_000);
    } while (flags.watch);
}

/** @param {NS} ns */
async function solveAll(ns, skip) {
    let solved = 0;
    let left = 0;
    for (const host of getAllServers(ns)) {
        for (const file of ns.ls(host, ".cct")) {
            // Contracts can vanish between listing and opening them.
            if (!ns.ls(host, file).includes(file)) continue;
            const contract = ns.codingcontract.getContract(file, host);
            if (!knownTypes.includes(contract.type)) {
                if (!skip.has(contract.type)) ns.tprint(`No solver for "${contract.type}", so it is left alone.`);
                skip.add(contract.type);
            }
            if (skip.has(contract.type)) {
                left++;
                continue;
            }
            const reward = contract.submit(solve(contract.type, contract.data));
            if (reward) {
                solved++;
                log(ns, `${host}: ${contract.type}. ${reward}`);
            } else {
                left++;
                skip.add(contract.type);
                ns.tprint(`Wrong answer for "${contract.type}" on ${host} (${file}). Skipping that type from now on.`);
            }
            // Let the game draw a frame; hundreds of contracts would freeze it.
            await ns.sleep(5);
        }
    }
    return { solved, left };
}
