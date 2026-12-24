# Bitburner scripts

Scripts live in `bitburner/`. Upload them to the game keeping the same folder layout
(`workers/` must sit next to `manager.js`).

## Quick start

```
run manager.js            # root everything, pick a target, hack it with all free RAM
                          # (later: kill manager.js and run hwgwBatch.js instead for much more income)
run buyServers.js         # buy/upgrade purchased servers with 25% of your money
run contracts.js --loop   # solve coding contracts as they appear
run status.js             # live dashboard in a log window
```

## Scripts

| Script | What it does |
|---|---|
| `manager.js` | Main money loop. Each round: roots new servers, picks the best target, copies workers to every rooted server and runs weaken → grow → hack as needed. Flags: `--reserve 32` (GB kept free on home), `--target n00dles` (force a target). |
| `targets.js` | Picks the best target (max money ÷ min security, hack level ≤ half yours). Run it directly to print the top 10. |
| `nukeServers.js` | Opens ports and nukes everything it can. `manager.js` already does this; run it alone if you only want rooting. |
| `buyServers.js` | Buys purchased servers up to the limit, then doubles the smallest one's RAM. Flags: `--budget 0.25`, `--prefix pserv`. |
| `contracts.js` | Finds coding contracts on every server and solves the 26 supported types (solvers in `contracts/solvers.js`). Unknown types are reported and left alone; experimental solvers are never used on a contract's last attempt. `--loop` re-scans every minute. |
| `status.js` | Dashboard: money, script income, hacking level, rooted servers, RAM use, and what `manager.js` or `hwgwBatch.js` is currently doing. |
| `ports.js` | Shared port numbers (`manager.js`/`hwgwBatch.js` → `status.js`). |
| `BladeburnerMananger.js` | Picks Bladeburner actions by success chance and rep gain; heals when HP or stamina is low. |
| `serverInfo.js` | Saves a snapshot of all servers to `/data/gameSnapshot.json`. |
| `justHacking.js` | Prints rooted hosts and whether a snapshot exists. |
| `getServers.js` | Shared helper: lists every reachable server. |
| `workers/*.js` | One-shot hack/grow/weaken workers (args: target, delay ms) launched by `manager.js` and `hwgwBatch.js`. |
| `hwgwBatch.js` | HWGW batcher: preps the target to min security / max money, then fires overlapping hack-weaken-grow-weaken batches that land 50 ms apart, using all free RAM. Run it **instead of** `manager.js`, not alongside. Flags: `--hack 0.1` (fraction of money per batch; lower it if one batch doesn't fit in RAM), `--spacer 50`, `--target`, `--reserve 32`. |
| `hosts.js` | Shared helpers: worker paths, free RAM per host, thread placement. |

`hackingContractCode.ipynb` has Python solvers for some coding contracts.

## Tests

The pure logic (contract solvers, target scoring, thread allocation, server buying) is tested in Node:

```
node --test
```

The `tests/` folder is for Node only; don't upload it to the game.
