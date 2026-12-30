import assert from "node:assert/strict";
import { test } from "node:test";
import { BLACK, EMPTY, PASS, Position, Search, WHITE } from "../bitburner/lib/go.js";

const at = (position, x, y) => position.cells[position.at(x, y)];

test("captures a surrounded stone", () => {
    const p = Position.read([".X...", "XO...", ".X...", ".....", "....."]);
    assert.equal(p.play(p.at(1, 2)), true);
    assert.equal(at(p, 1, 1), EMPTY);
    assert.equal(at(p, 1, 2), BLACK);
});

test("does not allow suicide, and leaves the board alone", () => {
    const p = Position.read([".O...", "O....", ".....", ".....", "....."]);
    const before = p.key();
    assert.equal(p.play(p.at(0, 0)), false);
    assert.equal(p.key(), before);
});

test("does not allow taking back a ko at once", () => {
    const p = Position.read([".XO..", "XO.O.", ".XO..", ".....", "....."]);
    assert.equal(p.play(p.at(1, 2)), true);
    assert.equal(at(p, 1, 1), EMPTY);
    assert.equal(p.play(p.at(1, 1)), false);
    p.play(PASS);
    p.play(PASS);
    assert.equal(p.turn, WHITE);
    assert.equal(p.play(p.at(1, 1)), true);
});

test("offline points count as walls", () => {
    const p = Position.read([".#...", "X....", ".....", ".....", "....."]);
    assert.equal(p.isEye(p.at(0, 0), BLACK), true);
    assert.equal(p.isEye(p.at(0, 0), WHITE), false);
});

test("counts stones and surrounded points", () => {
    const p = Position.read([".X.O.", ".X.O.", ".X.O.", ".X.O.", ".X.O."]);
    assert.equal(p.margin(), 0);
    const q = Position.read([".X...", ".X...", ".X.O.", ".X.O.", ".X.O."]);
    assert.equal(q.margin(), 10 - 3);
});

test("captures the group that is about to capture its own", () => {
    const p = Position.read(["OOOO.", "XXXXX", "OOOOO", "OOOOO", "....."]);
    const search = new Search(p, -6);
    search.think(150);
    assert.deepEqual(p.coordinates(search.best().move), [0, 4]);
});

test("does not repeat an earlier board", () => {
    const p = Position.read(["OOOO.", "XXXXO", ".....", "XXXXX", "....."]);
    const next = p.copy();
    next.play(p.at(0, 4));
    const search = new Search(p, 5.5, new Set([next.key()]));
    assert.ok(!search.root.children.some(({ move }) => move === p.at(0, 4)));
});
