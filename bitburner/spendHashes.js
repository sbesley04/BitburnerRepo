import { getAllServers } from "./getServers.js";
import { log, parseArgs } from "./lib/util.js";

const HELP = `
Spends hashes from Hacknet servers as they come in.

  run spendHashes.js                      sell them for money
  run spendHashes.js --for contracts      make coding contracts for solveContracts.js
  run spendHashes.js --for bladeburner    buy Bladeburner rank and skill points

  --for money    money, contracts, bladeburner, study, gym, corp, favor,
                 or target (cheaper hacking on one server)
  --target ""    server for "target", or company for "favor"
  --keep 0       hashes to keep`;

const SELL = "Sell for Money";
const LOWER_SECURITY = "Reduce Minimum Security";
const PLANS = {
    money: [SELL],
    contracts: ["Generate Coding Contract"],
    bladeburner: ["Exchange for Bladeburner Rank", "Exchange for Bladeburner SP"],
    study: ["Improve Studying"],
    gym: ["Improve Gym Training"],
    corp: ["Sell for Corporation Funds", "Exchange for Corporation Research"],
    favor: ["Company Favor"],
    target: [LOWER_SECURITY, "Increase Maximum Money"],
};

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["for", "money"], ["target", ""], ["keep", 0]], HELP);
    if (!flags) return;
    const plan = PLANS[flags.for];
    if (!plan) {
        ns.tprint(`Cannot spend hashes on "${flags.for}". Use one of: ${Object.keys(PLANS).join(", ")}.`);
        return;
    }
    if (ns.hacknet.hashCapacity() === 0) {
        ns.tprint("You have no Hacknet servers. They need BitNode 9 or Source-File 9.");
        return;
    }
    if (["favor", "target"].includes(flags.for) && !flags.target) {
        ns.tprint(`Add --target "name" to say which ${flags.for === "favor" ? "company" : "server"}.`);
        return;
    }

    if (flags.for === "target" && (flags.target.startsWith("hacknet-") || !getAllServers(ns).includes(flags.target))) {
        ns.tprint(`There is no server called "${flags.target}" to hack.`);
        return;
    }

    while (true) {
        const before = ns.hacknet.numHashes();
        const { bought, refused } = spend(ns, plan, flags.target, flags.keep);
        if (bought) log(ns, `Spent ${ns.format.number(before - ns.hacknet.numHashes())} hashes on ${bought} upgrades`);
        if (refused) {
            const forWhat = flags.target ? ` for "${flags.target}"` : "";
            ns.tprint(`The game refuses "${refused}"${forWhat}. Check the name, and that you have unlocked what it is for.`);
            return;
        }
        await ns.sleep(10_000);
    }
}

/**
 * Buys the cheapest option again and again until it runs out of hashes.
 * @param {NS} ns
 * @returns {{bought: number, refused?: string}} an upgrade it could pay for but did not get
 */
function spend(ns, plan, target, keep) {
    let bought = 0;
    while (true) {
        // Security cannot go below 1, but the game would still take the hashes.
        const useful = plan.filter((name) => name !== LOWER_SECURITY || ns.getServerMinSecurityLevel(target) > 1);
        const [upgrade] = useful.sort((a, b) => ns.hacknet.hashCost(a) - ns.hacknet.hashCost(b));
        const cost = ns.hacknet.hashCost(upgrade);
        const spare = ns.hacknet.numHashes() - keep;
        if (cost > spare) return { bought };
        // Selling always costs the same, so do it in one go.
        const count = upgrade === SELL ? Math.floor(spare / cost) : 1;
        if (!ns.hacknet.spendHashes(upgrade, target, count)) return { bought, refused: upgrade };
        bought += count;
    }
}
