import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { FILES } from "../bitburner/pull.js";
import { parseMoney } from "../bitburner/lib/util.js";

const root = new URL("../bitburner/", import.meta.url);
const scripts = readdirSync(root, { recursive: true }).filter((name) => name.endsWith(".js")).map((name) => name.replaceAll("\\", "/"));

test("pull.js downloads every script", () => {
    assert.deepEqual([...FILES].sort(), scripts.sort());
});

test("the README mentions every script you can run", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const missing = scripts.filter((name) => !name.includes("/") && !readme.includes(`\`${name}\``));
    assert.deepEqual(missing, []);
});

test("reads amounts of money", () => {
    assert.equal(parseMoney("1m"), 1e6);
    assert.equal(parseMoney("2.5b"), 2.5e9);
    assert.equal(parseMoney("$500K"), 5e5);
    assert.equal(parseMoney(1234), 1234);
    assert.equal(parseMoney(1e21), 1e21);
    assert.throws(() => parseMoney("lots"));
    assert.throws(() => parseMoney("-5m"));
});
