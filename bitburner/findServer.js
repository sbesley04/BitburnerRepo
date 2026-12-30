import { parseArgs } from "./lib/util.js";

const HELP = `
Shows how to get to a server, as a command you can paste into the terminal.
Part of a name is enough. Without a name it lists the servers that factions
want you to backdoor.

  run findServer.js CSEC
  run findServer.js`;

const FACTION_SERVERS = {
    "CSEC": "CyberSec",
    "avmnite-02h": "NiteSec",
    "I.I.I.I": "The Black Hand",
    "run4theh111z": "BitRunners",
    "fulcrumassets": "Fulcrum Secret Technologies",
    "w0r1d_d43m0n": "the end of this BitNode",
};

export const autocomplete = (data) => data.servers;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [], HELP);
    if (!flags) return;
    const paths = findPaths(ns);
    const wanted = String(flags._[0] ?? "").toLowerCase();
    const found = [...paths.keys()].filter((host) => (wanted ? host.toLowerCase().includes(wanted) : host in FACTION_SERVERS));
    if (!found.length) {
        ns.tprint(wanted ? `No server has "${flags._[0]}" in its name.` : "None of the faction servers are on your network.");
        return;
    }
    const lines = found.map((host) => {
        const steps = paths.get(host).map((step) => (step === "home" ? "home" : `connect ${step}`));
        if (host.startsWith("hacknet-")) return `${host}: your Hacknet server\n  ${steps.join("; ")}`;
        const level = ns.getServerRequiredHackingLevel(host);
        const notes = [
            ns.hasRootAccess(host) ? "rooted" : "no root access",
            `hacking ${level}${level > ns.getHackingLevel() ? " (too high for you)" : ""}`,
        ];
        if (FACTION_SERVERS[host]) notes.push(`for ${FACTION_SERVERS[host]}`);
        return `${host}: ${notes.join(", ")}\n  ${steps.join("; ")}`;
    });
    ns.tprint(`\n${lines.join("\n")}`);
}

/**
 * The way from home to every server.
 * @param {NS} ns
 * @returns {Map<string, string[]>}
 */
function findPaths(ns) {
    const paths = new Map([["home", ["home"]]]);
    for (const [host, path] of paths) {
        for (const next of ns.scan(host)) if (!paths.has(next)) paths.set(next, [...path, next]);
    }
    return paths;
}
