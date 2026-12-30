import assert from "node:assert/strict";
import { test } from "node:test";
import { GROW_RAM, HACK_RAM, placeBatches, planBatch, WEAKEN_RAM } from "../bitburner/lib/batch.js";
import { parseMoney } from "../bitburner/lib/util.js";

const SERVER = { maxMoney: 6e8, chance: 0.9, hackPart: 0.003, growRate: 0.001, weakenTime: 100_000, freeRam: 8192 };

test("a batch removes all the security it adds", () => {
    const { hacks, weakens1, grows, weakens2 } = planBatch(SERVER);
    assert.ok(weakens1 * 0.05 >= hacks * 0.002);
    assert.ok(weakens2 * 0.05 >= grows * 0.004);
});

test("a batch grows back what it takes", () => {
    const { grows, steal } = planBatch(SERVER);
    assert.ok((1 - steal) * Math.exp(grows * SERVER.growRate) >= 1);
});

test("no plan without RAM, money or a chance", () => {
    assert.equal(planBatch({ ...SERVER, freeRam: 4 }), null);
    assert.equal(planBatch({ ...SERVER, maxMoney: 0 }), null);
    assert.equal(planBatch({ ...SERVER, chance: 0 }), null);
});

test("never puts more on a server than fits, and never places part of a batch", () => {
    const plan = planBatch(SERVER);
    const hosts = [900, 700, 64, 33, 16, 8, 4].map((free, i) => ({ host: `s${i}`, free }));
    const jobs = placeBatches(plan, hosts);
    assert.ok(jobs.length > 0);
    const ram = { hack: HACK_RAM, grow: GROW_RAM, weaken: WEAKEN_RAM };
    for (const { host, free } of hosts) {
        const used = jobs.filter((j) => j.host === host).reduce((sum, j) => sum + j.threads * ram[j.job], 0);
        assert.ok(used <= free, `${host} uses ${used} of ${free}`);
    }
    const threads = (job) => jobs.filter((j) => j.job === job).reduce((sum, j) => sum + j.threads, 0);
    const batches = threads("hack") / plan.hacks;
    assert.ok(Number.isInteger(batches));
    assert.equal(threads("grow"), batches * plan.grows);
    assert.equal(threads("weaken"), batches * (plan.weakens1 + plan.weakens2));
});

test("reads amounts of money", () => {
    assert.equal(parseMoney("500k"), 5e5);
    assert.equal(parseMoney("$2.5b"), 2.5e9);
    assert.equal(parseMoney("1e9"), 1e9);
    assert.equal(parseMoney(0), 0);
    assert.throws(() => parseMoney("lots"), /not an amount/);
});
