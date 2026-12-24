// Run with: node --test
import assert from "node:assert";
const { batchThreads, batchDelays, isPrepped } = await import("../bitburner/hwgwBatch.js");
const { placeAll } = await import("../bitburner/hosts.js");

// Landing order: each job lands at delay + its duration. Must be H < W1 < G < W2, spacer apart.
for (const weakenTime of [1000, 37_123.4, 5e6]) {
  const times = { weakenTime, growTime: weakenTime * 0.8, hackTime: weakenTime / 4 };
  const d = batchDelays(times, 50);
  const land = [d.hack + times.hackTime, d.weaken1 + weakenTime, d.grow + times.growTime, d.weaken2 + weakenTime];
  assert.deepEqual(land.map(t => Math.round(t - land[0])), [0, 50, 100, 150]);
  assert.ok(Object.values(d).every(x => x >= 0), "no negative delays");
}

// Thread counts: 0.4% per hack thread, steal 10% -> 25 threads.
const t = batchThreads({
  hackPerThread: 0.004, hackFraction: 0.1,
  growThreadsFor: m => Math.log(m) / Math.log(1.004), // fake growth curve
  hackSec: 0.002, growSec: 0.004, weakenPerThread: 0.05,
});
assert.equal(t.hack, 25);
assert.equal(t.weaken1, 1);                       // 25*0.002 = 0.05
assert.ok(t.grow >= Math.log(1 / 0.9) / Math.log(1.004)); // enough to regrow 10%
assert.equal(t.weaken2, Math.ceil(t.grow * 0.004 / 0.05));
assert.equal(batchThreads({ hackPerThread: 0, hackFraction: 0.1, growThreadsFor: () => 1, hackSec: 1, growSec: 1, weakenPerThread: 1 }), null);
// Huge hack fraction is capped so grow math stays finite.
const big = batchThreads({ hackPerThread: 0.5, hackFraction: 5, growThreadsFor: m => m, hackSec: 0, growSec: 0, weakenPerThread: 1 });
assert.ok(Number.isFinite(big.grow));

assert.equal(isPrepped({ hackDifficulty: 5, minDifficulty: 5, moneyAvailable: 100, moneyMax: 100 }), true);
assert.equal(isPrepped({ hackDifficulty: 5.5, minDifficulty: 5, moneyAvailable: 100, moneyMax: 100 }), false);
assert.equal(isPrepped({ hackDifficulty: 5, minDifficulty: 5, moneyAvailable: 90, moneyMax: 100 }), false);

// placeAll is all-or-nothing and subtracts RAM on success.
const hosts = [{ host: "a", freeRam: 10 }, { host: "b", freeRam: 5 }];
const plans = placeAll(hosts, [{ ram: 2, threads: 4 }, { ram: 1, threads: 6 }]);
assert.deepEqual(plans, [[{ host: "a", threads: 4 }], [{ host: "a", threads: 2 }, { host: "b", threads: 4 }]]);
assert.deepEqual(hosts.map(h => h.freeRam), [0, 1]);
assert.equal(placeAll(hosts, [{ ram: 1, threads: 1 }, { ram: 1, threads: 1 }]), null);
assert.deepEqual(hosts.map(h => h.freeRam), [0, 1], "unchanged after failed placement");
console.log("batch tests pass");
