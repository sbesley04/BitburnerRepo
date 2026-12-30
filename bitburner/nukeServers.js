import { rootAll } from "./lib/hacking.js";
import { parseArgs } from "./lib/util.js";

const HELP = `
Gets root access on every server it can, using whichever port programs you own.

  run nukeServers.js            try every server once
  run nukeServers.js --watch    keep trying, for when you buy more programs

  --watch    try again every minute`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["watch", false]], HELP);
    if (!flags) return;
    do {
        const gained = rootAll(ns);
        if (gained.length) ns.tprint(`Rooted ${gained.length}: ${gained.join(", ")}`);
        else if (!flags.watch) ns.tprint("Nothing new to root. Buy more port programs from the dark web.");
        if (flags.watch) await ns.sleep(60_000);
    } while (flags.watch);
}
