/** Imports nothing, so that this file alone is enough to get all the others. */

const HELP = `
Downloads these scripts from GitHub into the folder this script is in,
replacing older copies. At the top level it makes a bitburner folder, so it
never replaces your other scripts. Restart running scripts to use the new ones.

  run bitburner/pull.js

  --branch main    branch to download from`;

const REPOSITORY = "https://raw.githubusercontent.com/sbesley04/BitburnerRepo";

export const FILES = [
    "bladeburnerManager.js",
    "buyServers.js",
    "crime.js",
    "findServer.js",
    "gangManager.js",
    "getServers.js",
    "goPlayer.js",
    "hacknetManager.js",
    "hwgwBatch.js",
    "info.js",
    "justHacking.js",
    "killAll.js",
    "lib/batch.js",
    "lib/contracts.js",
    "lib/crimes.js",
    "lib/forecast.js",
    "lib/gangMath.js",
    "lib/go.js",
    "lib/hacking.js",
    "lib/util.js",
    "nukeServers.js",
    "pull.js",
    "serverInfo.js",
    "shareRam.js",
    "sleeveManager.js",
    "solveContracts.js",
    "spendHashes.js",
    "start.js",
    "stockTrader.js",
    "targets.js",
    "workers/grow.js",
    "workers/hack.js",
    "workers/share.js",
    "workers/weaken.js",
    "xpGrind.js",
];

/** @param {NS} ns */
export async function main(ns) {
    const flags = ns.flags([["branch", "main"], ["help", false]]);
    if (flags.help) {
        ns.tprint(`\n${HELP.trim()}`);
        return;
    }
    const here = ns.getScriptName().replace(/[^/]*$/, "") || "bitburner/";
    const failed = [];
    for (const file of FILES) {
        // The number at the end keeps the browser from using an old copy.
        const url = `${REPOSITORY}/${flags.branch}/bitburner/${file}?${Date.now()}`;
        if (!(await ns.wget(url, here + file, "home"))) failed.push(file);
    }
    ns.tprint(failed.length
        ? `Could not download ${failed.length} of ${FILES.length} files from branch "${flags.branch}": ${failed.join(", ")}`
        : `Downloaded ${FILES.length} files. Now run ${here}start.js`);
}
