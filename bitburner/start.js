import { getAllServers } from "./getServers.js";
import { GANG_KARMA } from "./lib/crimes.js";
import { rootAll } from "./lib/hacking.js";
import { folder, money, parseArgs, parseMoney } from "./lib/util.js";

const HELP = `
Starts every script that fits your RAM and that you have unlocked, then stops.
Run it again after unlocking something or adding RAM: it skips what already runs.
Scripts go on home if they fit, and on another rooted server if not.
Everything but hacking gets at most half of your RAM.

  run start.js
  run start.js --list    only show what it would do

  --reserve 1m       money every script keeps
  --skip stockTrader leave a script out; repeat it to skip more`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["reserve", "1m"], ["skip", []], ["list", false]], HELP);
    if (!flags) return;
    parseMoney(flags.reserve);
    const rooted = flags.list ? [] : rootAll(ns);
    if (rooted.length) ns.tprint(`Got root access on ${rooted.join(", ")}`);

    const hosts = getAllServers(ns).filter((host) => ns.hasRootAccess(host) && ns.getServerMaxRam(host) > 0).map((host) => ({
        host,
        free: ns.getServerMaxRam(host) - ns.getServerUsedRam(host),
    }));
    const running = new Set(hosts.flatMap(({ host }) => ns.ps(host).map((script) => script.filename)));
    const total = hosts.reduce((sum, { host }) => sum + ns.getServerMaxRam(host), 0);
    let budget = total / 2;

    const here = folder(ns);
    const lines = [];
    for (const job of jobs(ns, flags.reserve, total)) {
        const file = `${here}${job.name}.js`;
        const size = ns.getScriptRam(file, "home");
        const say = (text) => lines.push(`  ${job.name.padEnd(20)} ${text}`);
        if (flags.skip.includes(job.name)) say("skipped");
        else if (running.has(file)) say("already running");
        else if (job.missing) say(`not started: ${job.missing}`);
        else if (size === 0) say(`not started: ${file} is not on home`);
        else if (!job.hacks && size > budget) say(`not started: needs ${ns.format.ram(size)}, and hacking needs the RAM more`);
        else {
            const place = findRoom(hosts, size);
            if (!place) say(`not started: needs ${ns.format.ram(size)} free on one server`);
            else if (flags.list || launch(ns, file, place.host, job.args)) {
                place.free -= size;
                if (!job.hacks) budget -= size;
                say(`${flags.list ? "would start" : "started"} on ${place.host} (${ns.format.ram(size)}) ${job.args.join(" ")}`);
            } else say(`did not start on ${place.host}`);
        }
    }
    ns.tprint(`\n${lines.join("\n")}`);
}

/**
 * What to start, most useful first, and why not if something is missing.
 * @param {NS} ns
 */
function jobs(ns, reserve, total) {
    const { currentNode, ownedSF } = ns.getResetInfo();
    const has = (n) => currentNode === n || ownedSF.has(n);
    const player = ns.getPlayer();
    const { strength, defense, dexterity, agility } = player.skills;

    const inGang = ns.gang.inGang();
    const canGang = inGang || currentNode === 2 || (has(2) && player.karma <= GANG_KARMA);
    const inBladeburner = ns.bladeburner.inBladeburner();
    const canBladeburner = inBladeburner || ((has(6) || has(7)) && Math.min(strength, defense, dexterity, agility) >= 100);
    const hashes = has(9) ? "" : "needs Hacknet servers (BitNode 9 or Source-File 9)";
    const batching = total >= 512;
    // Stocks would tie up everything, so leave half of your money for the rest.
    const stockReserve = Math.max(parseMoney(reserve), Math.floor(player.money / 2));

    return [
        { name: "nukeServers", args: ["--watch"] },
        { name: "spendHashes", args: [], missing: hashes },
        { name: "solveContracts", args: ["--watch"] },
        { name: "gangManager", args: ["--reserve", reserve], missing: canGang ? "" : "needs Source-File 2 and -54,000 karma" },
        { name: "bladeburnerManager", args: [], missing: canBladeburner ? "" : "needs Source-File 6 or 7 and 100 in every combat skill" },
        { name: "sleeveManager", args: ["--reserve", reserve], missing: has(10) ? "" : "needs Source-File 10" },
        { name: "hacknetManager", args: ["--reserve", reserve] },
        { name: "goPlayer", args: [] },
        { name: "buyServers", args: ["--reserve", reserve], missing: ns.cloud.getServerLimit() > 0 ? "" : "this BitNode does not allow cloud servers" },
        { name: "stockTrader", args: ["--reserve", String(stockReserve)], missing: ns.stock.hasTixApiAccess() ? "" : `needs TIX API access. Run stockTrader.js --buy-access once you have ${money(ns, 6e9)}` },
        { name: "crime", args: ["--for", "karma"], missing: crimeProblem(has, inGang, player.karma, canBladeburner) },
        batching ? { name: "hwgwBatch", args: [], hacks: true } : { name: "justHacking", args: [], hacks: true },
    ];
}

function crimeProblem(has, inGang, karma, canBladeburner) {
    if (!has(4)) return "needs Source-File 4";
    if (inGang || karma <= GANG_KARMA || !has(2)) return "you do not need karma. Run crime.js yourself to earn money";
    if (canBladeburner) return "it would interrupt Bladeburner";
    return "";
}

/** Home if there is room, then the smallest gap that fits. Hacknet servers last, since scripts slow them down. */
function findRoom(hosts, size) {
    const rank = ({ host }) => (host === "home" ? 0 : host.startsWith("hacknet-") ? 2 : 1);
    return hosts.filter(({ free }) => free >= size).sort((a, b) => rank(a) - rank(b) || a.free - b.free)[0];
}

/** @param {NS} ns */
function launch(ns, file, host, args) {
    if (host !== "home") ns.scp(ns.ls("home", folder(ns)).filter((name) => name.endsWith(".js")), host, "home");
    return ns.exec(file, host, 1, ...args) > 0;
}
