/**
 * Weakens once, landing at an exact time, or over and over.
 * Args: target, time to land (ms), how long a weaken takes (ms), repeat forever?
 * @param {NS} ns
 */
export async function main(ns) {
    const [target, landAt = 0, duration = 0, repeat = false] = ns.args;
    do {
        await ns.weaken(target, { additionalMsec: Math.max(0, landAt - duration - Date.now()) });
    } while (repeat);
}
