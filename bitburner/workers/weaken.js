/**
 * Worker: weaken a target once.
 * args: [target, delayMs = 0, ...tag]. The delay is added to the weaken time so
 * batches can line up landings; extra args only make each launch unique.
 * @param {NS} ns
 */
export async function main(ns) {
    const [target, delay = 0] = ns.args;
    await ns.weaken(target, { additionalMsec: Number(delay) });
}
