import { BLACK, PASS, Position, Search } from "./lib/go.js";
import { log, parseArgs } from "./lib/util.js";

/** What beating each opponent improves. */
const OPPONENTS = {
    "Netburners": "Hacknet production",
    "Slum Snakes": "crime success",
    "The Black Hand": "hacking money",
    "Tetrads": "combat levels",
    "Daedalus": "reputation",
    "Illuminati": "faster hack, grow and weaken",
};

const HELP = `
Plays IPvGO. Every game gives a lasting bonus until you install augmentations,
and winning several in a row gives more. Finishes a game that is under way.

  run goPlayer.js                          play each opponent in turn
  run goPlayer.js --opponent Daedalus      play one opponent

  --opponent all    ${Object.entries(OPPONENTS).map(([name, bonus]) => `${name}: ${bonus}`).join("\n                    ")}
  --size 0          board size: 5, 7, 9 or 13. 0 picks 5 against Illuminati, who
                    start with extra pieces on bigger boards, and 7 otherwise
  --think 1000      milliseconds to think about each move; more plays better
  --games 0         stop after this many games, 0 for never`;

/** Longest stretch of thinking before the game gets to draw a frame. */
const SLICE = 15;

/** @param {NS} ns */
export async function main(ns) {
    const flags = parseArgs(ns, [["opponent", "all"], ["size", 0], ["think", 1000], ["games", 0]], HELP);
    if (!flags) return;
    const names = Object.keys(OPPONENTS);
    const chosen = flags.opponent === "all" ? names : names.filter((name) => name.toLowerCase() === flags.opponent.toLowerCase());
    if (chosen.length === 0) {
        ns.tprint(`There is no opponent called "${flags.opponent}". Pick one of: all, ${names.join(", ")}.`);
        return;
    }
    if (![0, 5, 7, 9, 13].includes(flags.size)) {
        ns.tprint("The board size has to be 5, 7, 9 or 13.");
        return;
    }

    const tally = Object.fromEntries(names.map((name) => [name, { won: 0, played: 0 }]));
    const underWay = ns.go.getCurrentPlayer() !== "None" && ns.go.getOpponent() in tally && ns.go.getMoveHistory().length > 0;
    let resume = underWay;
    for (let game = 0; flags.games === 0 || game < flags.games; game++) {
        const opponent = resume ? ns.go.getOpponent() : chosen[game % chosen.length];
        if (!resume) ns.go.resetBoardState(opponent, flags.size || (opponent === "Illuminati" ? 5 : 7));
        resume = false;
        await playGame(ns, flags.think);
        const { blackScore, whiteScore } = ns.go.getGameState();
        const record = tally[opponent];
        record.played++;
        if (blackScore >= whiteScore) record.won++;
        log(ns, `${blackScore >= whiteScore ? "Beat" : "Lost to"} ${opponent} ${blackScore} to ${whiteScore}. ${record.won} of ${record.played} won, better ${OPPONENTS[opponent]}.`);
    }
}

/** @param {NS} ns */
async function playGame(ns, think) {
    if (ns.go.getCurrentPlayer() === "White") await ns.go.opponentNextTurn();
    const seen = new Set(ns.go.getMoveHistory().map((board) => Position.read(board).key()));
    while (ns.go.getCurrentPlayer() === "Black") {
        const position = Position.read(ns.go.getBoardState(), BLACK);
        seen.add(position.key());
        const { komi, blackScore, whiteScore, previousMove } = ns.go.getGameState();
        // Passing right after the other side passes ends the game.
        const canEnd = previousMove === null && seen.size > 1;
        if (canEnd && blackScore > whiteScore) {
            await ns.go.passTurn();
            return;
        }
        if (canEnd) position.passes = 1;

        const search = new Search(position, komi, seen);
        const end = performance.now() + think;
        while (search.root.children.length > 1 && performance.now() < end) {
            search.think(SLICE);
            await ns.sleep(1);
        }
        const { move } = search.best();
        if (move === PASS) {
            await ns.go.passTurn();
            continue;
        }
        position.play(move);
        seen.add(position.key());
        const [x, y] = position.coordinates(move);
        await ns.go.makeMove(x, y);
    }
}
