import assert from "node:assert/strict";
import { test } from "node:test";
import { ENOUGH, guess } from "../bitburner/lib/forecast.js";

/** Prices that go up or down 1% per tick, following a string of + and -. */
const walk = (steps) => [...steps].reduce((prices, step) => [...prices, prices.at(-1) * (step === "+" ? 1.01 : 1 / 1.01)], [100]);

test("says nothing until there is enough history", () => {
    assert.equal(guess(walk("+".repeat(ENOUGH - 1))), null);
    assert.notEqual(guess(walk("+".repeat(ENOUGH))), null);
});

test("follows the direction, but carefully", () => {
    const up = guess(walk("+++-".repeat(15)));
    assert.ok(up.forecast > 0.6 && up.forecast < 0.75, String(up.forecast));
    const down = guess(walk("---+".repeat(15)));
    assert.ok(down.forecast < 0.4 && down.forecast > 0.25, String(down.forecast));
    assert.ok(Math.abs(up.volatility - 0.01) < 0.001);
});

test("notices when a stock turns around", () => {
    assert.equal(guess(walk("+++-".repeat(12) + "--+-".repeat(3))).forecast, 0.5);
});
