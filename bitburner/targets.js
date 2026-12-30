import { planBatch, prepSeconds, worthwhile } from "./lib/batch.js";
import { hackTargets, workerHosts } from "./lib/hacking.js";
import { money, parseArgs } from "./lib/util.js";

const HELP = `
Shows which servers earn the most from batch hacking with the RAM you have free.
Only lists servers you have rooted and have the hacking level for.
Income is an estimate that ignores BitNode changes, so use it to compare.

  run targets.js

  --top 15          how many to show
  --home-free 32    GB to leave free on home`;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["top", 15], ["home-free", 32]], HELP);
    if (!flags) return;
    const freeRam = workerHosts(ns, flags["home-free"]).reduce((sum, h) => sum + h.free, 0);
    const rows = hackTargets(ns)
        .map((s) => {
            const income = planBatch({ ...s, freeRam })?.income ?? 0;
            const prep = prepSeconds(s, freeRam);
            return { ...s, income, prep, score: worthwhile(income, prep) };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, flags.top);
    if (!rows.length) {
        ns.tprint("Nothing to hack yet. Run nukeServers.js first.");
        return;
    }

    const table = [
        ["Server", "Income", "Prepare", "Chance", "Weaken", "Money", "of", "Security"],
        ...rows.map((s) => [
            s.host,
            `${money(ns, s.income)}/s`,
            s.prep < 1 ? "ready" : `${Math.ceil(s.prep / 60)}m`,
            ns.format.percent(s.chance, 0),
            `${Math.round(s.weakenTime / 1000)}s`,
            money(ns, s.cash),
            money(ns, s.maxMoney),
            `${s.minSecurity} +${s.extraSecurity.toFixed(1)}`,
        ]),
    ];
    const widths = table[0].map((_, i) => Math.max(...table.map((row) => row[i].length)));
    const lines = table.map((row) => row.map((cell, i) => (i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i]))).join("  "));
    ns.tprint(`\n${ns.format.ram(freeRam)} free for workers\n${lines.join("\n")}`);
}
