/**
 * Hacks once, landing at an exact time.
 * Args: target, time to land (ms), how long a hack takes (ms)
 * @param {NS} ns
 */
export async function main(ns) {
    const [target, landAt = 0, duration = 0] = ns.args;
    await ns.hack(target, { additionalMsec: Math.max(0, landAt - duration - Date.now()) });
}
