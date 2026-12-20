# Bitburner scripts

Scripts live in `bitburner/`. Upload them to the game keeping the same folder layout
(`workers/` must sit next to `manager.js`).

## Quick start

```
run manager.js            # root everything, pick a target, hack it with all free RAM
run buyServers.js         # buy/upgrade purchased servers with 25% of your money
```

## Scripts

| Script | What it does |
|---|---|
| `manager.js` | Main money loop. Each round: roots new servers, picks the best target, copies workers to every rooted server and runs weaken → grow → hack as needed. Flags: `--reserve 32` (GB kept free on home), `--target n00dles` (force a target). |
| `targets.js` | Picks the best target (max money ÷ min security, hack level ≤ half yours). Run it directly to print the top 10. |
| `nukeServers.js` | Opens ports and nukes everything it can. `manager.js` already does this; run it alone if you only want rooting. |
| `buyServers.js` | Buys purchased servers up to the limit, then doubles the smallest one's RAM. Flags: `--budget 0.25`, `--prefix pserv`. |
| `BladeburnerMananger.js` | Picks Bladeburner actions by success chance and rep gain; heals when HP or stamina is low. |
| `serverInfo.js` | Saves a snapshot of all servers to `/data/gameSnapshot.json`. |
| `justHacking.js` | Prints rooted hosts and whether a snapshot exists. |
| `getServers.js` | Shared helper: lists every reachable server. |
| `workers/*.js` | One-shot hack/grow/weaken workers launched by `manager.js`. |
| `hwgwBatch.js` | Placeholder for a future HWGW batcher. |

`hackingContractCode.ipynb` has Python solvers for some coding contracts.
