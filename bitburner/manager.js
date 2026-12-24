import { rootAll } from "./nukeServers.js";
import { pickTarget } from "./targets.js";
import { STATUS_PORT } from "./ports.js";

const SECURITY_SLACK = 5;     // weaken when security is this far above minimum
const MONEY_THRESHOLD = 0.75; // grow when money is below this fraction of max
const HACK_FRACTION = 0.5;    // steal this fraction of max money per hack round
const WEAKEN_PER_THREAD = 0.05;

/**
 * Decide what the target needs next. Pure function (testable outside the game).
 * @returns {"weaken"|"grow"|"hack"}
 */
export function chooseAction(server) {
    if (server.hackDifficulty > server.minDifficulty + SECURITY_SLACK) return "weaken";
    if (server.moneyAvailable < server.moneyMax * MONEY_THRESHOLD) return "grow";
    return "hack";
}

/**
 * Spread `wanted` threads across hosts by free RAM. Pure function.
 * @param {{host: string, freeRam: number}[]} hosts
 * @returns {{host: string, threads: number}[]}
 */
export function allocateThreads(hosts, scriptRam, wanted) {
    const plan = [];
    let remaining = wanted;
    for (const { host, freeRam } of hosts) {
        if (remaining <= 0) break;
        const threads = Math.min(remaining, Math.floor(freeRam / scriptRam));
        if (threads > 0) {
            plan.push({ host, threads });
            remaining -= threads;
        }
    }
    return plan;
}

/** How many threads the chosen action actually needs (so we don't waste RAM). @param {NS} ns */
function threadsNeeded(ns, action, target) {
    const s = ns.getServer(target);
    switch (action) {
        case "weaken":
            return Math.ceil((s.hackDifficulty - s.minDifficulty) / WEAKEN_PER_THREAD);
        case "grow":
            return Math.ceil(ns.growthAnalyze(target, s.moneyMax / Math.max(1, s.moneyAvailable)));
        case "hack":
            return Math.max(1, Math.floor(ns.hackAnalyzeThreads(target, s.moneyMax * HACK_FRACTION)));
    }
}

/** @param {NS} ns */
function actionTime(ns, action, target) {
    if (action === "weaken") return ns.getWeakenTime(target);
    if (action === "grow") return ns.getGrowTime(target);
    return ns.getHackTime(target);
}

/** @param {NS} ns */
export async function main(ns) {
    const flags = ns.flags([["reserve", 32], ["target", ""]]);
    // Workers live in workers/ next to this script, wherever it was uploaded.
    const dir = ns.getScriptName().replace(/[^/]*$/, "");
    const WORKERS = {
        hack: `${dir}workers/hack.js`,
        grow: `${dir}workers/grow.js`,
        weaken: `${dir}workers/weaken.js`,
    };
    ns.disableLog("ALL");
    let lastTarget = null;

    while (true) {
        const rooted = rootAll(ns);
        const target = flags.target || pickTarget(ns);
        if (!target) {
            ns.print("No target rooted yet; waiting.");
            await ns.sleep(5000);
            continue;
        }
        if (target !== lastTarget) {
            ns.tprint(`manager: targeting ${target}`);
            lastTarget = target;
        }

        const action = chooseAction(ns.getServer(target));
        const script = WORKERS[action];
        const scriptRam = ns.getScriptRam(script, "home");

        const hosts = rooted
            .filter(host => ns.getServerMaxRam(host) > 0)
            .map(host => {
                if (host !== "home") ns.scp(Object.values(WORKERS), host, "home");
                const reserve = host === "home" ? flags.reserve : 0;
                return { host, freeRam: ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - reserve };
            })
            .sort((a, b) => b.freeRam - a.freeRam);

        const plan = allocateThreads(hosts, scriptRam, threadsNeeded(ns, action, target));
        let launched = 0;
        for (const { host, threads } of plan) {
            if (ns.exec(script, host, threads, target, Date.now()) !== 0) launched += threads;
        }
        ns.print(`${action} ${target} x${launched}`);
        ns.clearPort(STATUS_PORT);
        ns.writePort(STATUS_PORT, JSON.stringify({ target, action, threads: launched, at: Date.now() }));

        // Wait for this round to land (or a short pause if nothing could launch).
        await ns.sleep(launched > 0 ? actionTime(ns, action, target) + 200 : 2000);
    }
}
