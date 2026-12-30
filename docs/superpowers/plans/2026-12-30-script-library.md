# Script Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Twenty standalone Bitburner scripts that automate the January save and later BitNodes.

**Architecture:** One file per script in `bitburner/`, sharing small libraries in `bitburner/lib/`. Decision logic that can be pure is pure, so plain Node can test it. Scripts are then run inside the real game code (v3.0.2) with the January save loaded.

**Tech Stack:** Netscript `.js` modules, `node --test`, the game's own Jest setup.

**Spec:** `docs/superpowers/specs/2026-12-30-script-library-design.md`

## Global Constraints

- Game version 3.0.x API names only (`ns.cloud`, `ns.ui.openTail`, `ns.format`).
- Every script: `--help`, and a clear exit when its feature is locked.
- Every script that spends money: `--reserve`, default `1m`, accepts `k/m/b/t`.
- Each script must fit on a 128GB home at Source-File 4 level 1.
- Worker scripts have no imports, so they can be copied to any server alone.
- Paths are worked out from the running script's folder, never hard-coded.

## Review Focus

1. A contract type the solver does not know: skip it, never submit a guess.
2. A wrong contract answer: stop trying that type, so no contract self-destructs.
3. BitNode 9 limits (no purchased servers, hacking level 1): say so and exit, or wait, without crashing.
4. A script killed or a server lost halfway through a loop: the next loop recovers.
5. Low money or RAM: do nothing that turn, never go below the reserve.

## Tasks

### Task 1: Shared library and contract solver

**Files:** create `bitburner/lib/util.js`, `bitburner/lib/contracts.js`, `bitburner/solveContracts.js`; test `tests/contracts.test.mjs`

**Produces:** `parseArgs(ns, schema, help) -> flags | null`, `parseMoney(text) -> number`, `folder(ns) -> string`, `solve(type, data) -> answer | undefined`

- [ ] Tests: each of the 30 contract types against the game's own checker, and every contract in the save
- [ ] Implement, run, commit

### Task 2: Hacking scripts

**Files:** create `bitburner/lib/hacking.js`, `bitburner/workers/{hack,grow,weaken,share}.js`, `nukeServers`, `justHacking`, `hwgwBatch`, `buyServers`, `xpGrind`, `shareRam`

**Produces:** `rootAll(ns) -> string[]`, `ramHosts(ns, homeReserve) -> {host, free}[]`, `planBatch(input) -> batch | null`

- [ ] Tests: batch thread counts cancel out security and money; jobs land in hack, weaken, grow, weaken order
- [ ] Implement, run in the game code, commit

### Task 3: Managers

**Files:** create `spendHashes`, `hacknetManager`, `gangManager`, `bladeburnerManager`, `sleeveManager`, `crime`; remove `BladeburnerMananger.js`

- [ ] Run each in the game code with the save loaded; check the state it changes
- [ ] Commit

### Task 4: Stock trader and Go player

**Files:** create `stockTrader`, `goPlayer`, `bitburner/lib/go.js`

- [ ] Tests: Go moves are legal, own eyes are never filled; trader never spends below the reserve
- [ ] Commit

### Task 5: Tools, launcher, README

**Files:** create `info`, `targets`, `findServer`, `killAll`, `start`, `README.md`; remove `.vscode/settings.json`

- [ ] Check every script's RAM with the game's own calculator
- [ ] Type-check against the game's definitions, independent review, push
