import { spread, workerHosts } from "./lib/hacking.js";
import { log, parseArgs } from "./lib/util.js";

const HELP = `
Shares free RAM with your faction, so faction work earns reputation faster.
Only helps while you are doing work for a faction. It takes RAM from the
hacking scripts. Kill this script to stop sharing.

  run shareRam.js                share everything that is free
  run shareRam.js --percent 50   share half of what is free on each server

  --percent 100     how much of the free RAM to use
  --home-free 32    GB to leave free on home`;

const SHARE_RAM = 4;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["percent", 100], ["home-free", 32]], HELP);
    if (!flags) return;
    const hosts = workerHosts(ns, flags["home-free"]).map((h) => ({ ...h, free: (h.free * flags.percent) / 100 }));
    const { pids, started } = spread(ns, "share", hosts, Infinity, SHARE_RAM);
    if (!started) {
        ns.tprint(`No server has ${SHARE_RAM}GB free to share.`);
        return;
    }
    ns.atExit(() => pids.forEach((pid) => ns.kill(pid)));
    ns.tprint(`Sharing ${ns.format.ram(started * SHARE_RAM)}. Faction reputation x${ns.getSharePower().toFixed(3)}. Kill this script to stop.`);
    while (true) {
        log(ns, `Faction reputation x${ns.getSharePower().toFixed(3)}`);
        await ns.sleep(60_000);
    }
}
