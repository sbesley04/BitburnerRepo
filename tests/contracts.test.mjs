// Run with: node --test
import assert from "node:assert";
const { SOLVERS } = await import("../bitburner/contracts/solvers.js");
const s = (type, data) => SOLVERS[type].solve(data);
const sameSet = (a, b) => assert.deepEqual([...a].sort(), [...b].sort());

// Examples from the game's contract descriptions / the existing notebook
assert.equal(s("Total Ways to Sum II", [148, [2, 4, 7, 9, 10, 12, 13, 15]]), 115355);
assert.equal(s("Total Ways to Sum", 71), 4697204);
assert.equal(s("Total Ways to Sum", 35), 14882);
assert.equal(s("Total Ways to Sum", 4), 4);
assert.deepEqual(s("Proper 2-Coloring of a Graph", [11, [[8,10],[0,9],[5,6],[7,10],[6,8],[0,1],[5,9],[4,5],[1,7],[1,5],[3,9],[7,9],[3,7],[0,4],[0,10],[1,8],[5,10]]]), []);
assert.deepEqual(s("Proper 2-Coloring of a Graph", [4, [[0,2],[0,3],[1,2],[1,3]]]), [0,0,1,1]);
assert.equal(s("HammingCodes: Integer to Encoded Binary", 8), "11110000");
assert.equal(s("HammingCodes: Integer to Encoded Binary", 21), "1001101011");
assert.equal(s("HammingCodes: Encoded Binary to Integer", "11110000"), 8);
assert.equal(s("HammingCodes: Encoded Binary to Integer", "1001101011"), 21);
assert.equal(s("HammingCodes: Encoded Binary to Integer", "1001101111"), 21); // one flipped bit
assert.equal(s("Compression II: LZ Decompression", "5aaabb450723abb"), "aaabbaaababababaabb");
assert.equal(s("Compression I: RLE Compression", "aaaaabccc"), "5a1b3c");
assert.equal(s("Compression I: RLE Compression", "aAaAaA"), "1a1A1a1A1a1A");
assert.equal(s("Compression I: RLE Compression", "111112333"), "511233");
assert.equal(s("Compression I: RLE Compression", "zzzzzzzzzzzzzzzzzzz"), "9z9z1z");
assert.equal(s("Encryption I: Caesar Cipher", ["ABC DEF", 3]), "XYZ ABC");
assert.equal(s("Encryption II: Vigenère Cipher", ["DASHBOARD", "LINUX"]), "OIFBYZIEX");
sameSet(s("Sanitize Parentheses in Expression", "()())()"), ["()()()", "(())()"]);
sameSet(s("Sanitize Parentheses in Expression", "(a)())()"), ["(a)()()", "(a())()"]);
assert.deepEqual(s("Sanitize Parentheses in Expression", ")("), [""]);
sameSet(s("Find All Valid Math Expressions", ["123", 6]), ["1+2+3", "1*2*3"]);
sameSet(s("Find All Valid Math Expressions", ["105", 5]), ["1*0+5", "10-5"]);
assert.deepEqual(s("Generate IP Addresses", "25525511135"), ["255.255.11.135", "255.255.111.35"]);
sameSet(s("Generate IP Addresses", "1938718066"), ["193.87.180.66"]);
assert.deepEqual(s("Merge Overlapping Intervals", [[1,3],[8,10],[2,6],[10,16]]), [[1,6],[8,16]]);
assert.deepEqual(s("Spiralize Matrix", [[1,2,3],[4,5,6],[7,8,9]]), [1,2,3,6,9,8,7,4,5]);
assert.deepEqual(s("Spiralize Matrix", [[1,2,3,4],[5,6,7,8],[9,10,11,12]]), [1,2,3,4,8,12,11,10,9,5,6,7]);
assert.deepEqual(s("Spiralize Matrix", [[1],[2],[3]]), [1,2,3]);
assert.equal(s("Minimum Path Sum in a Triangle", [[2],[3,4],[6,5,7],[4,1,8,3]]), 11);
assert.equal(s("Unique Paths in a Grid I", [3, 7]), 28);
assert.equal(s("Unique Paths in a Grid II", [[0,0,0],[0,1,0],[0,0,0]]), 2);
assert.equal(s("Shortest Path in a Grid", [[0,1,0,0,0],[0,0,0,1,0]]), "DRRURRD");
assert.equal(s("Shortest Path in a Grid", [[0,1],[1,0]]), "");
assert.equal(s("Find Largest Prime Factor", 13195), 29);
assert.equal(s("Find Largest Prime Factor", 97), 97);
assert.equal(s("Find Largest Prime Factor", 2 * 2 * 2), 2);
assert.equal(s("Subarray with Maximum Sum", [-2,1,-3,4,-1,2,1,-5,4]), 6);
assert.equal(s("Subarray with Maximum Sum", [-3,-1,-2]), -1);
assert.equal(s("Array Jumping Game", [2,3,1,1,4]), 1);
assert.equal(s("Array Jumping Game", [3,2,1,0,4]), 0);

// Brute-force cross-checks on random inputs
const rand = n => Math.floor(Math.random() * n);
function bruteStock(k, p, i = 0, holding = false) {
  if (i === p.length || (k === 0 && !holding)) return 0;
  let best = bruteStock(k, p, i + 1, holding);
  if (holding) best = Math.max(best, p[i] + bruteStock(k - 1, p, i + 1, false));
  else best = Math.max(best, -p[i] + bruteStock(k, p, i + 1, true));
  return best;
}
function bruteJumps(nums) {
  const dist = Array(nums.length).fill(Infinity); dist[0] = 0;
  for (let i = 0; i < nums.length; i++) for (let j = 1; j <= nums[i] && i + j < nums.length; j++)
    dist[i + j] = Math.min(dist[i + j], dist[i] + 1);
  const d = dist[nums.length - 1]; return d === Infinity ? 0 : d;
}
for (let t = 0; t < 2000; t++) {
  const prices = Array.from({ length: 1 + rand(9) }, () => rand(50));
  const k = 1 + rand(4);
  assert.equal(s("Algorithmic Stock Trader IV", [k, prices]), bruteStock(k, prices), `stock ${k} ${prices}`);
  assert.equal(s("Algorithmic Stock Trader I", prices), bruteStock(1, prices));
  assert.equal(s("Algorithmic Stock Trader II", prices), bruteStock(99, prices));
  assert.equal(s("Algorithmic Stock Trader III", prices), bruteStock(2, prices));
  const nums = Array.from({ length: 1 + rand(10) }, () => rand(4));
  assert.equal(s("Array Jumping Game II", nums), bruteJumps(nums), `jumps ${nums}`);
  const v = 1 + rand(1e6);
  const enc = s("HammingCodes: Integer to Encoded Binary", v);
  assert.equal(s("HammingCodes: Encoded Binary to Integer", enc), v);
  const flip = rand(enc.length);
  const bad = enc.slice(0, flip) + (enc[flip] === "1" ? "0" : "1") + enc.slice(flip + 1);
  assert.equal(s("HammingCodes: Encoded Binary to Integer", bad), v, `hamming flip ${v} ${flip}`);
  const digits = String(rand(1e5)); const target = rand(60) - 10;
  for (const expr of s("Find All Valid Math Expressions", [digits, target])) {
    assert.equal(expr.replace(/[^0-9]/g, ""), digits);
    assert.equal(eval(expr), target, expr);
  }
  const text = Array.from({ length: rand(30) }, () => "aab"[rand(3)]).join("");
  const rle = s("Compression I: RLE Compression", text);
  assert.equal(rle.replace(/(\d)(.)/g, (_, n, c) => c.repeat(n)), text);
}
console.log(`all contract tests pass (${Object.keys(SOLVERS).length} solvers)`);
