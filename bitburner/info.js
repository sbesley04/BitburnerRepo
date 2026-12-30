import { getAllServers } from "./getServers.js";
import { money, parseArgs } from "./lib/util.js";

const HELP = `
Live dashboard: money, RAM, hashes, gang, Bladeburner, IPvGO and running scripts.

  run info.js

  --seconds 2    time between updates`;

/** Updates used to work out how fast something changes. */
const SAMPLES = 30;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["seconds", 2]], HELP);
    if (!flags) return;
    ns.ui.openTail();
    ns.ui.setTailTitle("Dashboard");
    ns.ui.resizeTail(520, 460);
    const samples = [];
    while (true) {
        const now = { time: Date.now(), money: ns.getServerMoneyAvailable("home") };
        samples.push(now);
        if (samples.length > SAMPLES) samples.shift();
        const seconds = (now.time - samples[0].time) / 1000;
        const income = seconds > 0 ? (now.money - samples[0].money) / seconds : 0;
        ns.clearLog();
        ns.print(render(ns, now.money, income));
        await ns.sleep(Math.max(200, flags.seconds * 1000));
    }
}

/** @param {NS} ns */
function render(ns, cash, income) {
    const player = ns.getPlayer();
    const { currentNode, ownedSF } = ns.getResetInfo();
    const hosts = getAllServers(ns);
    const rooted = hosts.filter((host) => ns.hasRootAccess(host));
    const contracts = hosts.reduce((sum, host) => sum + ns.ls(host, ".cct").length, 0);
    const ram = (list) => {
        const used = list.reduce((sum, host) => sum + ns.getServerUsedRam(host), 0);
        const max = list.reduce((sum, host) => sum + ns.getServerMaxRam(host), 0);
        return `${bar(used / max)} ${ns.format.ram(used)} of ${ns.format.ram(max)}`;
    };
    const { strength, defense, dexterity, agility, charisma, hacking } = player.skills;

    const rows = [
        ["Money", `${money(ns, cash)}  ${income < 0 ? "-" : "+"}${money(ns, Math.abs(income))}/s`],
        ["BitNode", `${currentNode}, ${player.city}, karma ${ns.format.number(player.karma)}`],
        ["Skills", `hack ${hacking}, str ${strength}, def ${defense}, dex ${dexterity}, agi ${agility}, cha ${charisma}`],
        ["Home RAM", ram(["home"])],
        ["All RAM", ram(rooted)],
        ["Servers", `${rooted.length} of ${hosts.length} rooted, ${contracts} contracts waiting`],
    ];
    if (currentNode === 9 || ownedSF.has(9)) {
        const [hashes, most] = [ns.hacknet.numHashes(), ns.hacknet.hashCapacity()];
        if (most > 0) rows.push(["Hashes", `${bar(hashes / most)} ${ns.format.number(hashes)} of ${ns.format.number(most)}`]);
    }
    if (ns.gang.inGang()) {
        const gang = ns.gang.getGangInformation();
        rows.push(["Gang", `${gang.faction}, ${money(ns, gang.moneyGainRate * 5)}/s, ${ns.format.percent(gang.territory, 1)} territory`]);
        rows.push(["", `respect ${ns.format.number(gang.respect)}, wanted penalty ${ns.format.percent(1 - gang.wantedPenalty, 1)}`]);
    }
    if (ns.bladeburner.inBladeburner()) rows.push(["Bladeburner", `rank ${ns.format.number(ns.bladeburner.getRank())}`]);
    const games = Object.values(ns.go.analysis.getStats());
    if (games.length) {
        const sum = (key) => games.reduce((total, stats) => total + stats[key], 0);
        rows.push(["IPvGO", `${sum("wins")} won, ${sum("losses")} lost`]);
    }

    const scripts = {};
    for (const host of rooted) {
        for (const { filename, threads } of ns.ps(host)) scripts[filename] = (scripts[filename] ?? 0) + threads;
    }
    const names = Object.entries(scripts).sort(([a], [b]) => a.localeCompare(b));
    rows.push(...names.map(([name, threads], i) => [i === 0 ? "Running" : "", `${name}${threads > 1 ? ` x${ns.format.number(threads, 0)}` : ""}`]));
    return rows.map(([label, text]) => `${label.padEnd(12)} ${text}`).join("\n");
}

/** [||||------] */
function bar(share) {
    const filled = Math.round(10 * Math.min(1, share || 0));
    return `[${"|".repeat(filled)}${"-".repeat(10 - filled)}]`;
}
