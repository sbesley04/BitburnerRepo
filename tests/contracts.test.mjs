import assert from "node:assert/strict";
import { test } from "node:test";
import { knownTypes, solve } from "../bitburner/lib/contracts.js";

const EXAMPLES = [
    ["Find Largest Prime Factor", 13195, 29],
    ["Subarray with Maximum Sum", [-2, 1, -3, 4, -1, 2, 1, -5, 4], 6],
    ["Total Ways to Sum", 5, 6],
    ["Array Jumping Game", [2, 3, 1, 1, 4], 1],
    ["Array Jumping Game", [3, 2, 1, 0, 4], 0],
    ["Array Jumping Game II", [2, 3, 1, 1, 4], 2],
    ["Unique Paths in a Grid I", [3, 7], 28],
    ["Minimum Path Sum in a Triangle", [[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]], 11],
    ["Compression I: RLE Compression", "aaaaabccc", "5a1b3c"],
    ["Encryption I: Caesar Cipher", ["DEF", 3], "ABC"],
];

for (const [type, data, expected] of EXAMPLES) {
    test(`${type}: ${JSON.stringify(data)}`, () => assert.deepEqual(solve(type, data), expected));
}

test("knows every contract type in game version 3.0", () => assert.equal(knownTypes.length, 30));

test("gives no answer for a type it does not know", () => assert.equal(solve("Made Up Type", 1), undefined));
