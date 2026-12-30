/** Small helpers shared by every script. Nothing here costs RAM. */

/**
 * Reads the script's flags. Adds --help and --tail to whatever is in `schema`.
 * Prints the help text and returns null when --help was given.
 * @param {NS} ns
 * @param {[string, string | number | boolean | string[]][]} schema
 * @param {string} help
 */
export function parseArgs(ns, schema, help) {
    const flags = ns.flags([...schema, ["help", false], ["tail", false]]);
    if (flags.help) {
        ns.tprint("\n" + help.trim() + "\n  --tail           open the log window");
        return null;
    }
    ns.disableLog("ALL");
    if (flags.tail) ns.ui.openTail();
    return flags;
}

/** Turns "500k", "10m", "2.5b" or "1t" into a number. */
export function parseMoney(text) {
    const match = String(text).trim().match(/^\$?(\d*\.?\d+(?:e\+?\d+)?)([kmbt]?)$/i);
    if (!match) throw new Error(`"${text}" is not an amount. Try 500k, 10m or 2.5b.`);
    return Number(match[1]) * { "": 1, k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[match[2].toLowerCase()];
}

/** Folder the running script is in, ending in "/" (or "" at the top level). */
export function folder(ns) {
    return ns.getScriptName().replace(/[^/]*$/, "");
}

/** Prints to the log with the time in front. */
export function log(ns, message) {
    ns.print(`${new Date().toTimeString().slice(0, 8)} ${message}`);
}

/** "$1.234b" */
export function money(ns, amount) {
    return "$" + ns.format.number(amount);
}

/**
 * Whether an upgrade is cheap enough to buy without thinking: at most a tenth
 * of what you have above your reserve. Leaves money for the other scripts.
 */
export function affordable(ns, cost, reserve) {
    return cost <= (ns.getServerMoneyAvailable("home") - reserve) / 10;
}
