/** Worker: hack args[0] once. Extra args are ignored (used to make each launch unique). @param {NS} ns */
export async function main(ns) {
    await ns.hack(ns.args[0]);
}
