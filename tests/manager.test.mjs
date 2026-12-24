// Run with: node --test
import assert from "node:assert";
const d = "../bitburner/";
const { chooseAction } = await import(d + "manager.js");
const { allocateThreads } = await import(d + "hosts.js");
const { scoreTarget } = await import(d + "targets.js");
const { biggestAffordable } = await import(d + "buyServers.js");

const base = { hackDifficulty: 5, minDifficulty: 5, moneyAvailable: 100, moneyMax: 100 };
assert.equal(chooseAction({ ...base, hackDifficulty: 11 }), "weaken");
assert.equal(chooseAction({ ...base, moneyAvailable: 50 }), "grow");
assert.equal(chooseAction(base), "hack");

assert.deepEqual(allocateThreads([{ host: "a", freeRam: 10 }, { host: "b", freeRam: 4 }], 1.75, 7),
  [{ host: "a", threads: 5 }, { host: "b", threads: 2 }]);
assert.deepEqual(allocateThreads([{ host: "home", freeRam: -5 }], 1.75, 3), []);

const srv = { hasAdminRights: true, moneyMax: 1e6, minDifficulty: 10, requiredHackingSkill: 50, purchasedByPlayer: false };
assert.equal(scoreTarget(srv, 100), 1e5);
assert.equal(scoreTarget(srv, 80), 0);
assert.equal(scoreTarget({ ...srv, hasAdminRights: false }, 100), 0);
assert.equal(scoreTarget({ ...srv, purchasedByPlayer: true }, 100), 0);

assert.equal(biggestAffordable(r => r * 55000, 1e6, 1048576), 16);
assert.equal(biggestAffordable(r => r * 55000, 1, 1048576), 0);
console.log("all tests pass");
