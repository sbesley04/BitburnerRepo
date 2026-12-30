/**
 * Answers for every coding contract type in game version 3.0.x.
 * Nothing here touches `ns`, so it costs no RAM and can be tested outside the game.
 */

/** Best profit from at most `k` buy/sell pairs. */
function bestTrades(k, prices) {
    if (k >= prices.length / 2) {
        let total = 0;
        for (let i = 1; i < prices.length; i++) total += Math.max(0, prices[i] - prices[i - 1]);
        return total;
    }
    const holding = new Array(k + 1).fill(-Infinity);
    const cash = new Array(k + 1).fill(0);
    for (const price of prices) {
        for (let t = 1; t <= k; t++) {
            cash[t] = Math.max(cash[t], holding[t] + price);
            holding[t] = Math.max(holding[t], cash[t - 1] - price);
        }
    }
    return cash[k];
}

/** Number of ways to make `target` using any amount of each number in `parts`. */
function countSums(target, parts) {
    const ways = new Array(target + 1).fill(0);
    ways[0] = 1;
    for (const part of parts) {
        for (let i = part; i <= target; i++) ways[i] += ways[i - part];
    }
    return ways[target];
}

function largestPrimeFactor(n) {
    let rest = n;
    let largest = 1;
    for (let f = 2; f * f <= rest; f++) {
        while (rest % f === 0) {
            largest = f;
            rest /= f;
        }
    }
    return rest > 1 ? rest : largest;
}

function maxSubarray(values) {
    let best = -Infinity;
    let here = 0;
    for (const v of values) {
        here = Math.max(v, here + v);
        best = Math.max(best, here);
    }
    return best;
}

function spiralize(matrix) {
    const out = [];
    let [top, left, bottom, right] = [0, 0, matrix.length - 1, matrix[0].length - 1];
    while (top <= bottom && left <= right) {
        for (let c = left; c <= right; c++) out.push(matrix[top][c]);
        top++;
        for (let r = top; r <= bottom; r++) out.push(matrix[r][right]);
        right--;
        if (top <= bottom) for (let c = right; c >= left; c--) out.push(matrix[bottom][c]);
        bottom--;
        if (left <= right) for (let r = bottom; r >= top; r--) out.push(matrix[r][left]);
        left++;
    }
    return out;
}

/** Fewest jumps to the last index, or 0 if it cannot be reached. */
function fewestJumps(steps) {
    let jumps = 0;
    let end = 0;
    let reach = 0;
    for (let i = 0; i < steps.length - 1; i++) {
        reach = Math.max(reach, i + steps[i]);
        if (i === end) {
            if (reach === i) return 0;
            jumps++;
            end = reach;
        }
    }
    return jumps;
}

function canReachEnd(steps) {
    let reach = 0;
    for (let i = 0; i < steps.length && i <= reach; i++) reach = Math.max(reach, i + steps[i]);
    return reach >= steps.length - 1 ? 1 : 0;
}

function mergeIntervals(intervals) {
    const out = [];
    for (const [start, end] of [...intervals].sort((a, b) => a[0] - b[0])) {
        const last = out[out.length - 1];
        if (last && start <= last[1]) last[1] = Math.max(last[1], end);
        else out.push([start, end]);
    }
    return out;
}

function ipAddresses(digits) {
    const out = [];
    const isOctet = (s) => s.length > 0 && s.length <= 3 && Number(s) <= 255 && String(Number(s)) === s;
    for (let a = 1; a <= 3; a++) {
        for (let b = 1; b <= 3; b++) {
            for (let c = 1; c <= 3; c++) {
                const parts = [
                    digits.slice(0, a),
                    digits.slice(a, a + b),
                    digits.slice(a + b, a + b + c),
                    digits.slice(a + b + c),
                ];
                if (parts.every(isOctet)) out.push(parts.join("."));
            }
        }
    }
    return out;
}

function triangleMinPath(triangle) {
    let below = [...triangle[triangle.length - 1]];
    for (let r = triangle.length - 2; r >= 0; r--) {
        below = triangle[r].map((v, i) => v + Math.min(below[i], below[i + 1]));
    }
    return below[0];
}

/** Paths going only right or down, where 1 marks a blocked square. */
function countGridPaths(grid) {
    const row = new Array(grid[0].length).fill(0);
    row[0] = 1;
    for (const line of grid) {
        for (let c = 0; c < line.length; c++) {
            if (line[c]) row[c] = 0;
            else if (c > 0) row[c] += row[c - 1];
        }
    }
    return row[row.length - 1];
}

function shortestPath(grid) {
    const [rows, cols] = [grid.length, grid[0].length];
    const seen = grid.map((line) => line.map((v) => v !== 0));
    if (seen[0][0]) return "";
    seen[0][0] = true;
    let frontier = [[0, 0, ""]];
    while (frontier.length) {
        const next = [];
        for (const [r, c, path] of frontier) {
            if (r === rows - 1 && c === cols - 1) return path;
            for (const [dr, dc, step] of [[-1, 0, "U"], [1, 0, "D"], [0, -1, "L"], [0, 1, "R"]]) {
                const [nr, nc] = [r + dr, c + dc];
                if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || seen[nr][nc]) continue;
                seen[nr][nc] = true;
                next.push([nr, nc, path + step]);
            }
        }
        frontier = next;
    }
    return "";
}

/** Every distinct valid string left after removing as few parentheses as possible. */
function sanitizeParentheses(text) {
    const isValid = (s) => {
        let depth = 0;
        for (const ch of s) {
            if (ch === "(") depth++;
            else if (ch === ")" && --depth < 0) return false;
        }
        return depth === 0;
    };
    let level = new Set([text]);
    while (true) {
        const valid = [...level].filter(isValid);
        if (valid.length) return valid;
        const next = new Set();
        for (const s of level) {
            for (let i = 0; i < s.length; i++) {
                if (s[i] === "(" || s[i] === ")") next.add(s.slice(0, i) + s.slice(i + 1));
            }
        }
        level = next;
    }
}

function mathExpressions(digits, target) {
    const out = [];
    // `last` is the final multiplied group, so "*" can undo it and redo it.
    const walk = (at, expr, value, last) => {
        if (at === digits.length) {
            if (value === target) out.push(expr);
            return;
        }
        for (let end = at + 1; end <= digits.length; end++) {
            if (end > at + 1 && digits[at] === "0") break;
            const n = Number(digits.slice(at, end));
            if (at === 0) {
                walk(end, String(n), n, n);
                continue;
            }
            walk(end, `${expr}+${n}`, value + n, n);
            walk(end, `${expr}-${n}`, value - n, -n);
            walk(end, `${expr}*${n}`, value - last + last * n, last * n);
        }
    };
    walk(0, "", 0, 0);
    return out;
}

const isPowerOfTwo = (n) => (n & (n - 1)) === 0;

function hammingEncode(value) {
    const data = [...value.toString(2)].map(Number);
    const bits = [0];
    for (let i = 1; data.length; i++) bits.push(isPowerOfTwo(i) ? 0 : data.shift());
    let check = 0;
    bits.forEach((bit, i) => {
        if (bit) check ^= i;
    });
    for (let p = 1; p < bits.length; p *= 2) bits[p] = check & p ? 1 : 0;
    bits[0] = bits.reduce((a, b) => a + b, 0) % 2;
    return bits.join("");
}

function hammingDecode(text) {
    const bits = [...text].map(Number);
    let wrong = 0;
    bits.forEach((bit, i) => {
        if (bit) wrong ^= i;
    });
    if (wrong) bits[wrong] ^= 1;
    return parseInt(bits.filter((_, i) => i > 0 && !isPowerOfTwo(i)).join(""), 2);
}

/** A 0/1 color for each vertex, or [] when two colors are not enough. */
function twoColor(count, edges) {
    const near = Array.from({ length: count }, () => []);
    for (const [a, b] of edges) {
        near[a].push(b);
        near[b].push(a);
    }
    const color = new Array(count).fill(-1);
    for (let start = 0; start < count; start++) {
        if (color[start] !== -1) continue;
        color[start] = 0;
        const stack = [start];
        while (stack.length) {
            const v = stack.pop();
            for (const u of near[v]) {
                if (color[u] === color[v]) return [];
                if (color[u] !== -1) continue;
                color[u] = 1 - color[v];
                stack.push(u);
            }
        }
    }
    return color;
}

function rleCompress(text) {
    return text.replace(/(.)\1{0,8}/g, (same, ch) => same.length + ch);
}

function lzDecompress(text) {
    let out = "";
    let literal = true;
    for (let i = 0; i < text.length; literal = !literal) {
        const length = Number(text[i++]);
        if (length === 0) continue;
        if (literal) {
            out += text.slice(i, i + length);
            i += length;
        } else {
            const back = Number(text[i++]);
            for (let n = 0; n < length; n++) out += out[out.length - back];
        }
    }
    return out;
}

/** Shortest LZ encoding, worked out from the end of the text back to the start. */
function lzCompress(text) {
    const n = text.length;
    // best[kind][i]: shortest encoding of text.slice(i) if the next chunk is
    // a literal (kind 0) or a back-reference (kind 1).
    const best = [new Array(n + 1), new Array(n + 1)];
    best[0][n] = best[1][n] = "";
    const shorter = (a, b) => (b === undefined || a.length < b.length ? a : b);
    for (let i = n - 1; i >= 0; i--) {
        let literal;
        for (let len = 1; len <= Math.min(9, n - i); len++) {
            literal = shorter(len + text.slice(i, i + len) + best[1][i + len], literal);
        }
        let reference;
        for (let back = 1; back <= Math.min(9, i); back++) {
            for (let len = 1; len <= 9 && i + len <= n && text[i + len - 1] === text[i + len - 1 - back]; len++) {
                reference = shorter(`${len}${back}${best[0][i + len]}`, reference);
            }
        }
        // A "0" skips a chunk, which swaps which kind comes next.
        best[0][i] = reference === undefined ? literal : shorter(literal, "0" + reference);
        best[1][i] = shorter("0" + literal, reference);
    }
    return best[0][0];
}

function caesar(text, shift) {
    return text.replace(/[A-Z]/g, (ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 - shift + 26) % 26) + 65));
}

function vigenere(text, key) {
    return [...text]
        .map((ch, i) => String.fromCharCode(((ch.charCodeAt(0) + key.charCodeAt(i % key.length) - 130) % 26) + 65))
        .join("");
}

/** Square root of a BigInt, rounded to the nearest whole number. */
function bigSqrt(value) {
    if (value < 2n) return value;
    let root = 1n << BigInt(Math.ceil(value.toString(2).length / 2));
    while (true) {
        const next = (root + value / root) >> 1n;
        if (next >= root) break;
        root = next;
    }
    return value - root * root > root ? root + 1n : root;
}

function countPrimes(low, high) {
    const composite = new Uint8Array(high - low + 1);
    for (let f = 2; f * f <= high; f++) {
        for (let m = Math.max(f * f, Math.ceil(low / f) * f); m <= high; m += f) composite[m - low] = 1;
    }
    let count = 0;
    for (let n = Math.max(2, low); n <= high; n++) if (!composite[n - low]) count++;
    return count;
}

/** Opposite corners of the biggest all-zero rectangle. */
function largestRectangle(grid) {
    let best = 0;
    let corners = [[0, 0], [0, 0]];
    const cols = grid[0].length;
    for (let top = 0; top < grid.length; top++) {
        const open = new Array(cols).fill(true);
        for (let bottom = top; bottom < grid.length; bottom++) {
            let start = 0;
            for (let c = 0; c < cols; c++) {
                if (grid[bottom][c]) open[c] = false;
                if (!open[c]) {
                    start = c + 1;
                    continue;
                }
                const area = (c - start + 1) * (bottom - top + 1);
                if (area > best) {
                    best = area;
                    corners = [[top, start], [bottom, c]];
                }
            }
        }
    }
    return corners;
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const SOLVERS = {
    "Find Largest Prime Factor": largestPrimeFactor,
    "Subarray with Maximum Sum": maxSubarray,
    "Total Ways to Sum": (n) => countSums(n, range(1, n - 1)),
    "Total Ways to Sum II": ([n, parts]) => countSums(n, parts),
    "Spiralize Matrix": spiralize,
    "Array Jumping Game": canReachEnd,
    "Array Jumping Game II": fewestJumps,
    "Merge Overlapping Intervals": mergeIntervals,
    "Generate IP Addresses": ipAddresses,
    "Algorithmic Stock Trader I": (prices) => bestTrades(1, prices),
    "Algorithmic Stock Trader II": (prices) => bestTrades(prices.length, prices),
    "Algorithmic Stock Trader III": (prices) => bestTrades(2, prices),
    "Algorithmic Stock Trader IV": ([k, prices]) => bestTrades(k, prices),
    "Minimum Path Sum in a Triangle": triangleMinPath,
    "Unique Paths in a Grid I": ([rows, cols]) => countGridPaths(range(1, rows).map(() => new Array(cols).fill(0))),
    "Unique Paths in a Grid II": countGridPaths,
    "Shortest Path in a Grid": shortestPath,
    "Sanitize Parentheses in Expression": sanitizeParentheses,
    "Find All Valid Math Expressions": ([digits, target]) => mathExpressions(digits, target),
    "HammingCodes: Integer to Encoded Binary": hammingEncode,
    "HammingCodes: Encoded Binary to Integer": hammingDecode,
    "Proper 2-Coloring of a Graph": ([count, edges]) => twoColor(count, edges),
    "Compression I: RLE Compression": rleCompress,
    "Compression II: LZ Decompression": lzDecompress,
    "Compression III: LZ Compression": lzCompress,
    "Encryption I: Caesar Cipher": ([text, shift]) => caesar(text, shift),
    "Encryption II: Vigenère Cipher": ([text, key]) => vigenere(text, key),
    "Square Root": bigSqrt,
    "Total Number of Primes": ([low, high]) => countPrimes(low, high),
    "Largest Rectangle in a Matrix": largestRectangle,
};

/** Contract types this file can answer. */
export const knownTypes = Object.keys(SOLVERS);

/** The answer for a contract, or undefined if its type is not known here. */
export function solve(type, data) {
    return Object.hasOwn(SOLVERS, type) ? SOLVERS[type](data) : undefined;
}
