import { getAllServers } from "./getServers.js";
import { parseArgs } from "./lib/util.js";

const HELP = `
Stops every script on every server, except this one.

  run killAll.js
  run killAll.js --keep-home    leave the scripts on home running`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["keep-home", false]], HELP);
    if (!flags) return;
    const own = ns.getHostname();
    // This server goes last, in case that stops this script too.
    const hosts = getAllServers(ns).filter((host) => host !== own && !(flags["keep-home"] && host === "home"));
    if (!(flags["keep-home"] && own === "home")) hosts.push(own);
    const stopped = hosts.filter((host) => ns.killall(host, true));
    ns.tprint(stopped.length ? `Stopped the scripts on ${stopped.length} servers.` : "Nothing was running.");
}
