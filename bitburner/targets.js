import { getAllServers } from "./getServers.js";

/**
 * Score a server as a hacking target: more money and lower minimum security is better.
 * Pure function so it can be tested outside the game.
 */
export function scoreTarget(server, hackingLevel) {
    if (!server.hasAdminRights || !server.moneyMax || server.purchasedByPlayer) return 0;
    // Servers above half our level hack slowly and fail often; skip them (except when nothing else fits).
    if (server.requiredHackingSkill > Math.max(1, hackingLevel / 2)) return 0;
    return server.moneyMax / server.minDifficulty;
}

/** Return the hostname of the best target, or null if none is rooted yet. @param {NS} ns */
export function pickTarget(ns) {
    const level = ns.getHackingLevel();
    let best = null;
    let bestScore = 0;
    for (const host of getAllServers(ns)) {
        const score = scoreTarget(ns.getServer(host), level);
        if (score > bestScore) {
            best = host;
            bestScore = score;
        }
    }
    // Early game nothing may pass the half-level rule; n00dles is always safe.
    if (!best && ns.hasRootAccess("n00dles")) best = "n00dles";
    return best;
}

/** @param {NS} ns */
export async function main(ns) {
    const level = ns.getHackingLevel();
    const ranked = getAllServers(ns)
        .map(host => ({ host, score: scoreTarget(ns.getServer(host), level) }))
        .filter(t => t.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
    for (const { host, score } of ranked) {
        ns.tprint(`${host.padEnd(20)} score ${ns.formatNumber(score)}`);
    }
}
