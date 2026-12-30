/**
 * Rules and a Monte Carlo tree search for IPvGO. Uses no game functions, so it
 * costs no RAM. Boards are flat arrays with a border of offline points, which
 * means a point's neighbours always exist.
 */

export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
const OFFLINE = 3;
export const PASS = 0;

const CODES = { ".": EMPTY, X: BLACK, O: WHITE, "#": OFFLINE };

export class Position {
    /** Width of the board, without and with its border. */
    size = 0;
    width = 0;
    cells = new Uint8Array(0);
    /** Every place on the board that is not offline. */
    points = [0];
    turn = BLACK;
    /** Where the next move may not go, because it would undo the last capture. */
    ko = 0;
    passes = 0;
    last = PASS;
    /** Steps to the four neighbours of a point, and to the four diagonal ones. */
    sides = [0];
    corners = [0];
    /**
     * Scratch space that copies share. Place 0 is a corner of the border that
     * no search reaches, so it holds the number of the latest search.
     */
    marks = new Uint32Array(0);
    queue = new Uint16Array(0);

    /**
     * @param {string[]} columns board as the game gives it: columns[x][y]
     * @param {number} turn whose move it is
     */
    static read(columns, turn = BLACK) {
        const size = columns.length;
        const position = new Position();
        position.size = size;
        position.width = size + 2;
        position.cells = new Uint8Array(position.width ** 2).fill(OFFLINE);
        position.points = [];
        for (let x = 0; x < size; x++) {
            for (let y = 0; y < size; y++) {
                const p = position.at(x, y);
                position.cells[p] = CODES[columns[x][y]];
                if (columns[x][y] !== "#") position.points.push(p);
            }
        }
        position.turn = turn;
        position.sides = [1, -1, position.width, -position.width];
        position.corners = [position.width + 1, position.width - 1, 1 - position.width, -1 - position.width];
        position.marks = new Uint32Array(position.cells.length);
        position.queue = new Uint16Array(position.cells.length);
        return position;
    }

    copy() {
        const other = Object.assign(new Position(), this);
        other.cells = this.cells.slice();
        return other;
    }

    at(x, y) {
        return (x + 1) * this.width + y + 1;
    }

    /** @returns {[number, number]} */
    coordinates(p) {
        return [Math.floor(p / this.width) - 1, (p % this.width) - 1];
    }

    /** The board as one string, to compare it with earlier boards. */
    key() {
        return this.cells.join("");
    }

    /**
     * Looks at the group p belongs to. The group is left in the first
     * `length` places of this.queue.
     * @returns {{length: number, liberties: number, liberty: number}} counts liberties up to `limit`
     */
    group(p, limit) {
        const { cells, marks, queue, sides } = this;
        const mark = ++marks[0];
        const color = cells[p];
        let length = 1;
        let liberties = 0;
        let liberty = 0;
        queue[0] = p;
        marks[p] = mark;
        for (let i = 0; i < length; i++) {
            for (let s = 0; s < 4; s++) {
                const q = queue[i] + sides[s];
                if (marks[q] === mark) continue;
                if (cells[q] === color) {
                    marks[q] = mark;
                    queue[length++] = q;
                } else if (cells[q] === EMPTY) {
                    marks[q] = mark;
                    liberty = q;
                    if (++liberties >= limit) return { length, liberties, liberty };
                }
            }
        }
        return { length, liberties, liberty };
    }

    /** Plays a move for whoever's turn it is. Returns false, changing nothing, if it is not allowed. */
    play(p) {
        const { cells, sides } = this;
        if (p === PASS) {
            this.passes++;
            this.ko = 0;
            this.last = PASS;
            this.turn = 3 - this.turn;
            return true;
        }
        if (cells[p] !== EMPTY || p === this.ko) return false;
        const enemy = 3 - this.turn;
        cells[p] = this.turn;
        let captured = 0;
        let lastCaptured = 0;
        for (let s = 0; s < 4; s++) {
            const q = p + sides[s];
            if (cells[q] !== enemy) continue;
            const { length, liberties } = this.group(q, 1);
            if (liberties > 0) continue;
            for (let i = 0; i < length; i++) cells[this.queue[i]] = EMPTY;
            captured += length;
            lastCaptured = q;
        }
        const own = this.group(p, 2);
        if (own.liberties === 0) {
            cells[p] = EMPTY;
            return false;
        }
        this.ko = captured === 1 && own.length === 1 && own.liberties === 1 ? lastCaptured : 0;
        this.passes = 0;
        this.last = p;
        this.turn = enemy;
        return true;
    }

    /** Whether p is a point the player should keep empty, because it keeps their group alive. */
    isEye(p, color) {
        const { cells, sides, corners } = this;
        for (let s = 0; s < 4; s++) {
            const c = cells[p + sides[s]];
            if (c !== color && c !== OFFLINE) return false;
        }
        let enemies = 0;
        let edges = 0;
        for (let s = 0; s < 4; s++) {
            const c = cells[p + corners[s]];
            if (c === 3 - color) enemies++;
            if (c === OFFLINE) edges = 1;
        }
        return enemies + edges < 2;
    }

    /** Stones and surrounded points of black minus those of white. */
    margin() {
        const { cells, sides, queue, marks } = this;
        const mark = ++marks[0];
        let margin = 0;
        for (const start of this.points) {
            const color = cells[start];
            if (color === BLACK) margin++;
            else if (color === WHITE) margin--;
            else if (marks[start] !== mark) {
                let length = 1;
                let seen = 0;
                queue[0] = start;
                marks[start] = mark;
                for (let i = 0; i < length; i++) {
                    for (let s = 0; s < 4; s++) {
                        const q = queue[i] + sides[s];
                        if (cells[q] === BLACK || cells[q] === WHITE) seen |= cells[q];
                        else if (cells[q] === EMPTY && marks[q] !== mark) {
                            marks[q] = mark;
                            queue[length++] = q;
                        }
                    }
                }
                if (seen === BLACK) margin += length;
                else if (seen === WHITE) margin -= length;
            }
        }
        return margin;
    }
}

const STEPS = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43];

/** Saves a group the last move put in danger, or captures the stone just played. */
function urgentMove(position) {
    const { last, cells, sides, turn } = position;
    if (last === PASS) return PASS;
    const attacker = position.group(last, 2);
    if (attacker.liberties === 1) return attacker.liberty;
    for (let s = 0; s < 4; s++) {
        const q = last + sides[s];
        if (cells[q] !== turn) continue;
        const { liberties, liberty } = position.group(q, 2);
        if (liberties !== 1) continue;
        let open = 0;
        for (let t = 0; t < 4; t++) if (cells[liberty + sides[t]] === EMPTY) open++;
        if (open > 1) return liberty;
    }
    return PASS;
}

/** Plays mostly random moves until neither side has a useful one. Notes who played each point first. */
function playOut(position, first) {
    const { points } = position;
    const count = points.length;
    for (let moves = 0; position.passes < 2 && moves < 3 * count; moves++) {
        const { turn } = position;
        let p = Math.random() < 0.9 ? urgentMove(position) : PASS;
        if (p === PASS || !position.play(p)) {
            let i = Math.floor(Math.random() * count);
            let step = STEPS[Math.floor(Math.random() * STEPS.length)];
            if (count % step === 0) step = 1;
            p = PASS;
            for (let tries = 0; tries < count; tries++) {
                i = (i + step) % count;
                const q = points[i];
                if (position.cells[q] === EMPTY && !position.isEye(q, turn) && position.play(q)) {
                    p = q;
                    break;
                }
            }
            if (p === PASS) position.play(PASS);
        }
        if (first[p] === 0) first[p] = turn;
    }
}

function node(move) {
    return { move, visits: 0, wins: 0, hintVisits: 0, hintWins: 0, children: null };
}

export class Search {
    /**
     * @param {Position} position it has to be black's turn
     * @param {number} komi points white gets for going second
     * @param {Set<string>} seen keys of earlier boards, which may not come back
     */
    constructor(position, komi, seen = new Set()) {
        this.position = position;
        this.komi = komi;
        this.root = node(PASS);
        this.root.children = this.moves(position).filter(({ move }) => {
            const next = position.copy();
            next.play(move);
            return move === PASS || !seen.has(next.key());
        });
        this.first = new Uint8Array(position.cells.length);
    }

    moves(position) {
        const found = [node(PASS)];
        for (const p of position.points) {
            if (position.cells[p] !== EMPTY || position.isEye(p, position.turn)) continue;
            if (position.copy().play(p)) found.push(node(p));
        }
        return found;
    }

    /** Tries out moves for about this many milliseconds. */
    think(ms) {
        const end = performance.now() + ms;
        do {
            for (let i = 0; i < 8; i++) this.tryOne();
        } while (performance.now() < end);
    }

    tryOne() {
        const { first } = this;
        const position = this.position.copy();
        const path = [this.root];
        first.fill(0);
        let current = this.root;
        while (current.children && position.passes < 2) {
            current = this.pick(current);
            const { turn } = position;
            if (!position.play(current.move)) break;
            if (first[current.move] === 0) first[current.move] = turn;
            path.push(current);
        }
        if (!current.children && position.passes < 2 && current.visits > 3) current.children = this.moves(position);
        playOut(position, first);

        const margin = position.margin() - this.komi;
        // Winning is what counts, but more points also give a bigger bonus.
        const result = 0.9 * (margin > 0 ? 1 : 0) + 0.1 * Math.min(1, Math.max(0, 0.5 + margin / (2 * position.points.length)));
        let turn = BLACK;
        for (let i = 0; i < path.length; i++) {
            const { children } = path[i];
            path[i].visits++;
            // A node's wins are counted for the player who chose it.
            path[i].wins += turn === BLACK ? 1 - result : result;
            if (children) {
                const own = turn === BLACK ? result : 1 - result;
                for (const child of children) {
                    if (first[child.move] !== turn || child.move === PASS) continue;
                    child.hintVisits++;
                    child.hintWins += own;
                }
            }
            turn = 3 - turn;
        }
    }

    pick(parent) {
        const spread = 0.35 * Math.sqrt(Math.log(parent.visits + 1));
        let best = null;
        let bestValue = -1;
        for (const child of parent.children) {
            const n = child.visits;
            // Moves that did well anywhere in a game are a good first guess.
            // Passing has no such record, so only its own results count.
            const trust = child.move === PASS ? 0 : Math.sqrt(400 / (3 * n + 400));
            const hint = (child.hintWins + 1) / (child.hintVisits + 2);
            const value = (1 - trust) * (n ? child.wins / n : 0) + trust * hint + spread / Math.sqrt(n + 1);
            if (value > bestValue) {
                bestValue = value;
                best = child;
            }
        }
        return best;
    }

    /** @returns {{move: number, chance: number, tried: number}} the move that held up best */
    best() {
        const top = this.root.children.reduce((a, b) => (b.visits > a.visits ? b : a));
        return { move: top.move, chance: top.visits ? top.wins / top.visits : 0, tried: this.root.visits };
    }
}
