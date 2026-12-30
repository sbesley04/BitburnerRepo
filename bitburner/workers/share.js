/**
 * Shares this server's RAM with your faction until it is killed.
 * @param {NS} ns
 */
export async function main(ns) {
    while (true) await ns.share();
}
