/**
 * Pure solvers for Bitburner coding contracts, keyed by contract type.
 * No `ns` use here, so this file costs no RAM and can be tested outside the game.
 *
 * `experimental` solvers are less battle-tested; the runner only uses them
 * when the contract has attempts to spare.
 */

function largestPrimeFactor(n) {
    let factor = 2;
    let last = 1;
    while (n > 1 && factor * factor <= n) {
        while (n % factor === 0) {
            last = factor;
            n /= factor;
        }
        factor++;
    }
    return n > 1 ? n : last;
}

function maxSubarraySum(nums) {
    let best = nums[0];
    let current = 0;
    for (const x of nums) {
        current = Math.max(x, current + x);
        best = Math.max(best, current);
    }
    return best;
}

function waysToSum(target, numbers) {
    const ways = Array(target + 1).fill(0);
    ways[0] = 1;
    for (const num of numbers) {
        for (let i = num; i <= target; i++) ways[i] += ways[i - num];
    }
    return ways[target];
}

function spiralize(matrix) {
    const out = [];
    if (matrix.length === 0) return out;
    let top = 0, bottom = matrix.length - 1, left = 0, right = matrix[0].length - 1;
    while (top <= bottom && left <= right) {
        for (let c = left; c <= right; c++) out.push(matrix[top][c]);
        top++;
        for (let r = top; r <= bottom; r++) out.push(matrix[r][right]);
        right--;
        if (top <= bottom) {
            for (let c = right; c >= left; c--) out.push(matrix[bottom][c]);
            bottom--;
        }
        if (left <= right) {
            for (let r = bottom; r >= top; r--) out.push(matrix[r][left]);
            left++;
        }
    }
    return out;
}

function canJump(nums) {
    let reach = 0;
    for (let i = 0; i < nums.length && i <= reach; i++) reach = Math.max(reach, i + nums[i]);
    return reach >= nums.length - 1 ? 1 : 0;
}

function minJumps(nums) {
    if (nums.length <= 1) return 0;
    let jumps = 0, end = 0, farthest = 0;
    for (let i = 0; i < nums.length - 1; i++) {
        if (i > farthest) return 0;
        farthest = Math.max(farthest, i + nums[i]);
        if (i === end) {
            if (farthest <= i) return 0;
            jumps++;
            end = farthest;
            if (end >= nums.length - 1) return jumps;
        }
    }
    return end >= nums.length - 1 ? jumps : 0;
}

function mergeIntervals(intervals) {
    const sorted = intervals.map(i => [...i]).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const interval of sorted) {
        const last = out[out.length - 1];
        if (last && interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
        else out.push(interval);
    }
    return out;
}

function generateIps(digits) {
    const s = String(digits);
    const out = [];
    const valid = part => part.length > 0 && part.length <= 3 &&
        (part === "0" || part[0] !== "0") && Number(part) <= 255;
    for (let a = 1; a <= 3; a++) for (let b = 1; b <= 3; b++) for (let c = 1; c <= 3; c++) {
        const d = s.length - a - b - c;
        if (d < 1 || d > 3) continue;
        const parts = [s.slice(0, a), s.slice(a, a + b), s.slice(a + b, a + b + c), s.slice(a + b + c)];
        if (parts.every(valid)) out.push(parts.join("."));
    }
    return out;
}

/** Max profit with at most k buy/sell transactions. */
function stockProfit(k, prices) {
    if (prices.length < 2 || k <= 0) return 0;
    if (k >= prices.length / 2) {
        let profit = 0;
        for (let i = 1; i < prices.length; i++) profit += Math.max(0, prices[i] - prices[i - 1]);
        return profit;
    }
    const buy = Array(k + 1).fill(-Infinity);
    const sell = Array(k + 1).fill(0);
    for (const p of prices) {
        for (let t = 1; t <= k; t++) {
            buy[t] = Math.max(buy[t], sell[t - 1] - p);
            sell[t] = Math.max(sell[t], buy[t] + p);
        }
    }
    return sell[k];
}

function minTrianglePath(triangle) {
    const row = [...triangle[triangle.length - 1]];
    for (let r = triangle.length - 2; r >= 0; r--) {
        for (let c = 0; c <= r; c++) row[c] = triangle[r][c] + Math.min(row[c], row[c + 1]);
    }
    return row[0];
}

function uniquePaths([rows, cols]) {
    const dp = Array(cols).fill(1);
    for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) dp[c] += dp[c - 1];
    return dp[cols - 1];
}

function uniquePathsWithObstacles(grid) {
    const cols = grid[0].length;
    const dp = Array(cols).fill(0);
    dp[0] = grid[0][0] === 1 ? 0 : 1;
    for (const row of grid) {
        for (let c = 0; c < cols; c++) {
            if (row[c] === 1) dp[c] = 0;
            else if (c > 0) dp[c] += dp[c - 1];
        }
    }
    return dp[cols - 1];
}

function shortestGridPath(grid) {
    const rows = grid.length, cols = grid[0].length;
    if (grid[0][0] === 1 || grid[rows - 1][cols - 1] === 1) return "";
    const moves = [[-1, 0, "U"], [1, 0, "D"], [0, -1, "L"], [0, 1, "R"]];
    const prev = new Map([["0,0", null]]);
    const queue = [[0, 0]];
    for (let head = 0; head < queue.length; head++) {
        const [r, c] = queue[head];
        if (r === rows - 1 && c === cols - 1) {
            let path = "";
            let key = `${r},${c}`;
            while (prev.get(key)) {
                const [from, dir] = prev.get(key);
                path = dir + path;
                key = from;
            }
            return path;
        }
        for (const [dr, dc, dir] of moves) {
            const nr = r + dr, nc = c + dc, key = `${nr},${nc}`;
            if (nr < 0 || nc < 0 || nr >= rows || nc >= cols || grid[nr][nc] === 1 || prev.has(key)) continue;
            prev.set(key, [`${r},${c}`, dir]);
            queue.push([nr, nc]);
        }
    }
    return "";
}

function sanitizeParentheses(expr) {
    const balanced = s => {
        let depth = 0;
        for (const ch of s) {
            if (ch === "(") depth++;
            else if (ch === ")" && --depth < 0) return false;
        }
        return depth === 0;
    };
    let level = new Set([expr]);
    while (level.size > 0) {
        const found = [...level].filter(balanced);
        if (found.length > 0) return found;
        const next = new Set();
        for (const s of level) {
            for (let i = 0; i < s.length; i++) {
                if (s[i] === "(" || s[i] === ")") next.add(s.slice(0, i) + s.slice(i + 1));
            }
        }
        level = next;
    }
    return [""];
}

function validMathExpressions([digits, target]) {
    const out = [];
    function search(pos, expr, value, lastTerm) {
        if (pos === digits.length) {
            if (value === target) out.push(expr);
            return;
        }
        for (let end = pos + 1; end <= digits.length; end++) {
            const part = digits.slice(pos, end);
            if (part.length > 1 && part[0] === "0") break;
            const n = Number(part);
            if (pos === 0) {
                search(end, part, n, n);
            } else {
                search(end, `${expr}+${part}`, value + n, n);
                search(end, `${expr}-${part}`, value - n, -n);
                search(end, `${expr}*${part}`, value - lastTerm + lastTerm * n, lastTerm * n);
            }
        }
    }
    search(0, "", 0, 0);
    return out;
}

function twoColor([vertices, edges]) {
    const adj = Array.from({ length: vertices }, () => []);
    for (const [u, v] of edges) {
        adj[u].push(v);
        adj[v].push(u);
    }
    const colors = Array(vertices).fill(-1);
    for (let start = 0; start < vertices; start++) {
        if (colors[start] !== -1) continue;
        colors[start] = 0;
        const queue = [start];
        for (let head = 0; head < queue.length; head++) {
            const node = queue[head];
            for (const next of adj[node]) {
                if (colors[next] === -1) {
                    colors[next] = 1 - colors[node];
                    queue.push(next);
                } else if (colors[next] === colors[node]) {
                    return [];
                }
            }
        }
    }
    return colors;
}

function rleCompress(s) {
    let out = "";
    for (let i = 0; i < s.length;) {
        let run = 1;
        while (run < 9 && s[i + run] === s[i]) run++;
        out += run + s[i];
        i += run;
    }
    return out;
}

function lzDecompress(s) {
    let out = "";
    let literal = true;
    for (let i = 0; i < s.length;) {
        const len = Number(s[i]);
        if (literal) {
            out += s.slice(i + 1, i + 1 + len);
            i += 1 + len;
        } else if (len === 0) {
            i += 1;
        } else {
            const back = Number(s[i + 1]);
            for (let j = 0; j < len; j++) out += out[out.length - back];
            i += 2;
        }
        literal = !literal;
    }
    return out;
}

function caesar([text, shift]) {
    return [...text].map(ch => {
        if (ch < "A" || ch > "Z") return ch;
        return String.fromCharCode((ch.charCodeAt(0) - 65 - shift + 26 * 100) % 26 + 65);
    }).join("");
}

function vigenere([text, key]) {
    return [...text].map((ch, i) => String.fromCharCode(
        (ch.charCodeAt(0) - 65 + key.charCodeAt(i % key.length) - 65) % 26 + 65,
    )).join("");
}

const isPowerOfTwo = i => (i & (i - 1)) === 0;

/** Extended Hamming code: bit 0 is overall parity, parity bits at powers of two. */
function hammingEncode(value) {
    const data = value.toString(2).split("").map(Number);
    let parityBits = 0;
    while (2 ** parityBits < data.length + parityBits + 1) parityBits++;
    const length = data.length + parityBits + 1;
    const bits = Array(length).fill(0);
    let d = 0;
    for (let i = 1; i < length; i++) if (!isPowerOfTwo(i)) bits[i] = data[d++];
    for (let p = 1; p < length; p *= 2) {
        let parity = 0;
        for (let i = 1; i < length; i++) if (i & p) parity ^= bits[i];
        bits[p] = parity;
    }
    bits[0] = bits.reduce((a, b) => a ^ b, 0);
    return bits.join("");
}

function hammingDecode(encoded) {
    const bits = encoded.split("").map(Number);
    let syndrome = 0;
    bits.forEach((bit, i) => { if (bit) syndrome ^= i; });
    if (syndrome) bits[syndrome] ^= 1;
    const data = bits.filter((_, i) => i > 0 && !isPowerOfTwo(i)).join("");
    return parseInt(data, 2);
}

export const SOLVERS = {
    "Find Largest Prime Factor": { solve: largestPrimeFactor },
    "Subarray with Maximum Sum": { solve: maxSubarraySum },
    "Total Ways to Sum": { solve: n => waysToSum(n, Array.from({ length: n - 1 }, (_, i) => i + 1)) },
    "Total Ways to Sum II": { solve: ([n, nums]) => waysToSum(n, nums) },
    "Spiralize Matrix": { solve: spiralize },
    "Array Jumping Game": { solve: canJump },
    "Array Jumping Game II": { solve: minJumps },
    "Merge Overlapping Intervals": { solve: mergeIntervals },
    "Generate IP Addresses": { solve: generateIps },
    "Algorithmic Stock Trader I": { solve: prices => stockProfit(1, prices) },
    "Algorithmic Stock Trader II": { solve: prices => stockProfit(prices.length, prices) },
    "Algorithmic Stock Trader III": { solve: prices => stockProfit(2, prices) },
    "Algorithmic Stock Trader IV": { solve: ([k, prices]) => stockProfit(k, prices) },
    "Minimum Path Sum in a Triangle": { solve: minTrianglePath },
    "Unique Paths in a Grid I": { solve: uniquePaths },
    "Unique Paths in a Grid II": { solve: uniquePathsWithObstacles },
    "Shortest Path in a Grid": { solve: shortestGridPath },
    "Sanitize Parentheses in Expression": { solve: sanitizeParentheses },
    "Find All Valid Math Expressions": { solve: validMathExpressions },
    "Proper 2-Coloring of a Graph": { solve: twoColor },
    "Compression I: RLE Compression": { solve: rleCompress },
    "Compression II: LZ Decompression": { solve: lzDecompress },
    "Encryption I: Caesar Cipher": { solve: caesar },
    "Encryption II: Vigenère Cipher": { solve: vigenere },
    "HammingCodes: Integer to Encoded Binary": { solve: hammingEncode, experimental: true },
    "HammingCodes: Encoded Binary to Integer": { solve: hammingDecode, experimental: true },
};
