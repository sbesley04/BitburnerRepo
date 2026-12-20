/**
 * Buy and upgrade purchased servers.
 * Usage: run buyServers.js [--budget 0.25] [--prefix pserv]
 * Spends at most `budget` of current money per purchase. Doubles the smallest
 * server's RAM once the server limit is reached. Stops when everything is maxed.
 * @param {NS} ns
 */
export async function main(ns) {
    const flags = ns.flags([["budget", 0.25], ["prefix", "pserv"]]);
    const maxRam = ns.getPurchasedServerMaxRam();

    while (true) {
        const money = ns.getServerMoneyAvailable("home") * flags.budget;
        const owned = ns.getPurchasedServers();

        if (owned.length < ns.getPurchasedServerLimit()) {
            const ram = biggestAffordable(ram => ns.getPurchasedServerCost(ram), money, maxRam);
            if (ram >= 8) {
                const name = ns.purchaseServer(`${flags.prefix}-${owned.length}`, ram);
                if (name) ns.tprint(`Bought ${name} with ${ns.formatRam(ram)}`);
            }
        } else {
            const smallest = owned
                .map(host => ({ host, ram: ns.getServerMaxRam(host) }))
                .sort((a, b) => a.ram - b.ram)[0];
            if (smallest.ram >= maxRam) {
                ns.tprint("All purchased servers are at max RAM. Done.");
                return;
            }
            const newRam = smallest.ram * 2;
            if (ns.getPurchasedServerUpgradeCost(smallest.host, newRam) <= money &&
                ns.upgradePurchasedServer(smallest.host, newRam)) {
                ns.tprint(`Upgraded ${smallest.host} to ${ns.formatRam(newRam)}`);
            }
        }
        await ns.sleep(5000);
    }
}

/** Largest power-of-two RAM whose cost fits the budget (0 if none). Pure function. */
export function biggestAffordable(costOf, budget, maxRam) {
    let best = 0;
    for (let ram = 2; ram <= maxRam; ram *= 2) {
        if (costOf(ram) <= budget) best = ram;
        else break;
    }
    return best;
}
