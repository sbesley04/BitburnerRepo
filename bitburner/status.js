import { getAllServers } from "./getServers.js";
import { STATUS_PORT } from "./ports.js";

/**
 * Live dashboard in this script's log window.
 * Usage: run status.js
 * @param {NS} ns
 */
export async function main(ns) {
    ns.disableLog("ALL");
    if (ns.ui?.openTail) ns.ui.openTail(); else ns.tail();

    while (true) {
        const rooted = getAllServers(ns).filter(h => ns.hasRootAccess(h));
        let ramUsed = 0, ramMax = 0;
        for (const host of rooted) {
            ramUsed += ns.getServerUsedRam(host);
            ramMax += ns.getServerMaxRam(host);
        }
        const [incomePerSec] = ns.getTotalScriptIncome();
        const raw = ns.peek(STATUS_PORT);
        const round = raw === "NULL PORT DATA" ? null : JSON.parse(raw);

        ns.clearLog();
        ns.print(`Money        ${ns.formatNumber(ns.getServerMoneyAvailable("home"))}`);
        ns.print(`Script income ${ns.formatNumber(incomePerSec)}/s`);
        ns.print(`Hacking level ${ns.getHackingLevel()}`);
        ns.print(`Rooted        ${rooted.length} servers`);
        ns.print(`RAM in use    ${ns.formatRam(ramUsed)} / ${ns.formatRam(ramMax)} (${ramMax ? Math.round(100 * ramUsed / ramMax) : 0}%)`);
        if (round) {
            const t = ns.getServer(round.target);
            const age = Math.round((Date.now() - round.at) / 1000);
            ns.print(`Hacking       ${round.action} ${round.target} x${round.threads} (${age}s ago)`);
            ns.print(`  money       ${ns.formatNumber(t.moneyAvailable)} / ${ns.formatNumber(t.moneyMax)}`);
            ns.print(`  security    ${t.hackDifficulty.toFixed(2)} (min ${t.minDifficulty})`);
        } else {
            ns.print("Hacking       manager.js / hwgwBatch.js not running");
        }
        await ns.sleep(1000);
    }
}
