import { log, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Buys cloud servers and keeps doubling the smallest one until all are maxed.
BitNode 9 does not allow cloud servers, so this exits there.

  run buyServers.js                  buy and upgrade as money comes in
  run buyServers.js --reserve 1b     always keep $1b

  --reserve 1m    money to keep
  --min 64        smallest server worth buying, in GB
  --once          spend what you can now, then stop`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["reserve", "1m"], ["min", 64], ["once", false]], HELP);
    if (!flags) return;
    const reserve = parseMoney(flags.reserve);
    const limit = ns.cloud.getServerLimit();
    if (limit === 0) {
        ns.tprint("This BitNode does not allow cloud servers.");
        return;
    }
    const maxRam = ns.cloud.getRamLimit();
    // The game only sells powers of 2.
    const minRam = Math.min(maxRam, 2 ** Math.ceil(Math.log2(Math.max(2, flags.min))));

    while (true) {
        while (spendOnce(ns, reserve, limit, maxRam, minRam)) await ns.sleep(0);
        const names = ns.cloud.getServerNames();
        if (names.length >= limit && names.every((name) => ns.getServerMaxRam(name) >= maxRam)) {
            ns.tprint(`All ${limit} cloud servers are at ${ns.format.ram(maxRam)}. Done.`);
            return;
        }
        if (flags.once) return;
        await ns.sleep(10_000);
    }
}

/** Makes one purchase if there is money for it. Returns whether it did. */
function spendOnce(ns, reserve, limit, maxRam, minRam) {
    const budget = ns.getServerMoneyAvailable("home") - reserve;
    const names = ns.cloud.getServerNames();

    if (names.length < limit) {
        let ram = minRam;
        if (ns.cloud.getServerCost(ram) > budget) return false;
        while (ram * 2 <= maxRam && ns.cloud.getServerCost(ram * 2) <= budget) ram *= 2;
        const cost = ns.cloud.getServerCost(ram);
        const name = ns.cloud.purchaseServer(`cloud-${names.length}`, ram);
        if (name) log(ns, `Bought ${name} with ${ns.format.ram(ram)} for ${money(ns, cost)}`);
        return name !== "";
    }

    const [smallest] = names.sort((a, b) => ns.getServerMaxRam(a) - ns.getServerMaxRam(b));
    const ram = ns.getServerMaxRam(smallest) * 2;
    if (ram > maxRam) return false;
    const cost = ns.cloud.getServerUpgradeCost(smallest, ram);
    if (cost > budget || !ns.cloud.upgradeServer(smallest, ram)) return false;
    log(ns, `Upgraded ${smallest} to ${ns.format.ram(ram)} for ${money(ns, cost)}`);
    return true;
}
