import { log, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Buys the Hacknet upgrade that pays for itself soonest, over and over.
Works for Hacknet nodes and Hacknet servers. A hash counts as $250k, which is
what it sells for. Cache is not bought, since it earns nothing.

  run hacknetManager.js

  --reserve 1m    money to keep
  --hours 12      skip upgrades that take longer than this to pay off
  --once          buy what is worth it now, then stop`;

const HASH_VALUE = 250_000;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["reserve", "1m"], ["hours", 12], ["once", false]], HELP);
    if (!flags) return;
    const reserve = parseMoney(flags.reserve);
    let spent = 0;

    while (true) {
        const best = options(ns).sort((a, b) => a.cost / a.gain - b.cost / b.gain)[0];
        const worthIt = best && best.cost / best.gain <= flags.hours * 3600;
        if (worthIt && ns.getServerMoneyAvailable("home") - best.cost >= reserve && best.buy()) {
            spent += best.cost;
            log(ns, `${best.name} for ${money(ns, best.cost)}, pays off in ${ns.format.time((best.cost / best.gain) * 1000)}`);
            await ns.sleep(1);
            continue;
        }
        if (flags.once) {
            ns.tprint(`Spent ${money(ns, spent)}. ${worthIt ? `Next: ${best.name} for ${money(ns, best.cost)}.` : `Nothing left pays off within ${flags.hours} hours.`}`);
            return;
        }
        await ns.sleep(worthIt ? 5_000 : 60_000);
    }
}

/**
 * Everything that can be bought now, with its cost and extra dollars per second.
 * @param {NS} ns
 */
function options(ns) {
    const net = ns.hacknet;
    const count = net.numNodes();
    if (count === 0) return [{ name: "First node", cost: net.getPurchaseNodeCost(), gain: Infinity, buy: () => net.purchaseNode() >= 0 }];

    const found = [];
    let newNode = 0;
    for (let i = 0; i < count; i++) {
        const node = net.getNodeStats(i);
        const isServer = node.hashCapacity !== undefined;
        // Income as if no scripts were using the server's RAM.
        const free = isServer ? 1 - node.ramUsed / node.ram : 1;
        const income = (node.production / Math.max(free, 0.01)) * (isServer ? HASH_VALUE : 1);
        const factors = {
            level: node.level,
            ram: isServer ? 1.07 ** Math.log2(node.ram) : 1.035 ** (node.ram - 1),
            cores: node.cores + (isServer ? 4 : 5),
        };
        const upgraded = {
            level: node.level + 1,
            ram: isServer ? factors.ram * 1.07 : 1.035 ** (2 * node.ram - 1),
            cores: factors.cores + 1,
        };
        const add = (part, cost, buy) => {
            const gain = income * (upgraded[part] / factors[part] - 1);
            if (Number.isFinite(cost) && gain > 0) found.push({ name: `${node.name} ${part}`, cost, gain, buy });
        };
        add("level", net.getLevelUpgradeCost(i), () => net.upgradeLevel(i));
        add("ram", net.getRamUpgradeCost(i), () => net.upgradeRam(i));
        add("cores", net.getCoreUpgradeCost(i), () => net.upgradeCore(i));
        newNode = income / (factors.level * factors.ram * factors.cores) * (isServer ? 5 : 6);
    }
    // A new node earns little until it is upgraded, so judge it by what the
    // others earn on average for its price.
    if (count < net.maxNumNodes()) {
        found.push({ name: "New node", cost: net.getPurchaseNodeCost(), gain: Math.max(newNode, averageIncome(ns, count) / 4), buy: () => net.purchaseNode() >= 0 });
    }
    return found;
}

function averageIncome(ns, count) {
    let total = 0;
    for (let i = 0; i < count; i++) {
        const node = ns.hacknet.getNodeStats(i);
        total += node.production * (node.hashCapacity === undefined ? 1 : HASH_VALUE);
    }
    return total / count;
}
