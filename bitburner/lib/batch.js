/** Batch arithmetic. Nothing here touches `ns`, so it costs no RAM and can be tested outside the game. */

/** Security added by one thread, and removed by one weaken thread. */
export const HACK_SECURITY = 0.002;
export const GROW_SECURITY = 0.004;
export const WEAKEN_SECURITY = 0.05;

/** RAM per worker thread, in GB. */
export const HACK_RAM = 1.7;
export const GROW_RAM = 1.75;
export const WEAKEN_RAM = 1.75;

const STEAL = [0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

/**
 * Picks how much to steal per batch so that the free RAM earns the most.
 * A batch is hack, weaken, grow, weaken, and leaves the server as it found it.
 *
 * @param {object} input
 * @param {number} input.maxMoney
 * @param {number} input.chance       chance that a hack works, 0 to 1
 * @param {number} input.hackPart     share of the money one hack thread takes
 * @param {number} input.growRate     natural log of the growth from one grow thread
 * @param {number} input.weakenTime   in ms
 * @param {number} input.freeRam      in GB
 * @param {number} [input.gap]        ms between landings
 * @param {number} [input.maxBatches]
 * @returns {null | {hacks: number, weakens1: number, grows: number, weakens2: number,
 *   ram: number, batches: number, steal: number, income: number}} income is per second
 */
export function planBatch({ maxMoney, chance, hackPart, growRate, weakenTime, freeRam, gap = 50, maxBatches = 300 }) {
    if (!(maxMoney > 0 && chance > 0 && hackPart > 0 && growRate > 0)) return null;
    let best = null;
    for (const wanted of STEAL) {
        const hacks = Math.max(1, Math.floor(wanted / hackPart));
        const steal = hacks * hackPart;
        if (steal > 0.95) continue;
        // 10% extra, because leveling up partway through makes each hack take more.
        const grows = Math.ceil((-Math.log(1 - steal) / growRate) * 1.1) + 1;
        const weakens1 = Math.ceil((hacks * HACK_SECURITY) / WEAKEN_SECURITY);
        const weakens2 = Math.ceil((grows * GROW_SECURITY) / WEAKEN_SECURITY);
        const ram = hacks * HACK_RAM + grows * GROW_RAM + (weakens1 + weakens2) * WEAKEN_RAM;
        const batches = Math.min(maxBatches, Math.floor(freeRam / ram));
        if (batches < 1) continue;
        const income = (batches * steal * maxMoney * chance * 1000) / (weakenTime + 4 * gap * batches);
        if (!best || income > best.income) {
            best = { hacks, weakens1, grows, weakens2, ram, batches, steal, income };
        }
    }
    return best;
}

/**
 * Estimates what a server is like at minimum security, from its fixed stats.
 * Uses the game's formulas without BitNode multipliers, which are the same for
 * every server, so it is right for comparing servers but not for exact income.
 *
 * @param {{maxMoney: number, minSecurity: number, required: number, growth: number}} server
 * @param {number} level your hacking level
 */
export function estimate({ maxMoney, minSecurity, required, growth }, level) {
    const openness = (100 - minSecurity) / 100;
    const skill = 1.75 * level;
    return {
        maxMoney,
        chance: Math.min(1, Math.max(0, (openness * (skill - required)) / skill)),
        hackPart: Math.max(0, (openness * (level - required + 1)) / level / 240),
        growRate: (Math.min(Math.log(1 + 0.03 / minSecurity), 0.00349388925425578) * growth) / 100,
        weakenTime: (20_000 * (2.5 * required * minSecurity + 500)) / (level + 50),
    };
}

/** Seconds needed to bring a server to minimum security and full money. */
export function prepSeconds({ cash, maxMoney, extraSecurity, growRate, weakenTime }, freeRam) {
    const grows = Math.log(maxMoney / Math.max(1, cash)) / growRate;
    const weakens = (extraSecurity + grows * GROW_SECURITY) / WEAKEN_SECURITY;
    return (Math.ceil(((grows + weakens) * WEAKEN_RAM) / Math.max(1, freeRam)) * weakenTime) / 1000;
}

/** Scales income down when a server needs a lot of work first, spread over an hour. */
export function worthwhile(income, prep) {
    return (income * 3600) / (3600 + prep);
}

/**
 * Money per second from one thread, counting the grows and weakens
 * that each hack makes necessary.
 */
export function incomePerThread({ maxMoney, chance, hackPart, growRate, weakenTime }) {
    const growsPerHack = hackPart / growRate;
    const weakensPerHack = (HACK_SECURITY + growsPerHack * GROW_SECURITY) / WEAKEN_SECURITY;
    const threadSeconds = (weakenTime / 1000) * (0.25 + 0.8 * growsPerHack + weakensPerHack);
    return (maxMoney * hackPart * chance) / threadSeconds;
}

/**
 * Fits whole batches into the free RAM of real servers.
 * Jobs are split across servers when none has room for all of one.
 *
 * @param {ReturnType<typeof planBatch>} plan
 * @param {{host: string, free: number}[]} hosts not changed
 * @returns {{host: string, job: "hack" | "weaken" | "grow", threads: number, slot: number}[]}
 *   slot is the landing order: 4 per batch, in the order hack, weaken, grow, weaken
 */
export function placeBatches(plan, hosts) {
    let pool = hosts.map((h) => ({ ...h }));
    const placed = [];
    for (let b = 0; b < plan.batches; b++) {
        const trial = pool.map((h) => ({ ...h }));
        const jobs = [];
        const wanted = [
            ["grow", plan.grows, GROW_RAM, 2],
            ["hack", plan.hacks, HACK_RAM, 0],
            ["weaken", plan.weakens2, WEAKEN_RAM, 3],
            ["weaken", plan.weakens1, WEAKEN_RAM, 1],
        ];
        const fits = wanted.every(([job, threads, ram, order]) => {
            const parts = take(trial, threads, ram);
            for (const part of parts ?? []) jobs.push({ ...part, job, slot: b * 4 + order });
            return parts !== null;
        });
        if (!fits) break;
        placed.push(...jobs);
        pool = trial;
    }
    return placed;
}

/** Reserves RAM for `threads`, or returns null if there is not enough. Changes `pool`. */
function take(pool, threads, ram) {
    const whole = pool.find((h) => h.free >= threads * ram);
    if (whole) {
        whole.free -= threads * ram;
        return [{ host: whole.host, threads }];
    }
    const parts = [];
    let left = threads;
    for (const h of pool) {
        const here = Math.min(left, Math.floor(h.free / ram));
        if (here < 1) continue;
        h.free -= here * ram;
        left -= here;
        parts.push({ host: h.host, threads: here });
        if (left === 0) return parts;
    }
    return null;
}
