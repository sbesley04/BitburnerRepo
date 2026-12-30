# Script library: design

**Status:** approved 2026-12-30.

## Why

The repo was restarted from scratch and most of what is in it does not run. The
goal is a set of scripts that lets the game mostly run itself, starting with
what pays off in the January save (BitNode 9).

## What gets built

Twenty scripts for game version 3.0.x, in `bitburner/`:

| Group | Scripts |
|---|---|
| Pays off now | `solveContracts`, `spendHashes`, `hacknetManager`, `gangManager`, `bladeburnerManager`, `sleeveManager` |
| Hacking | `nukeServers`, `justHacking`, `hwgwBatch`, `buyServers`, `xpGrind`, `shareRam` |
| Extras | `stockTrader`, `goPlayer`, `crime` |
| Tools | `info` (dashboard), `targets`, `findServer`, `killAll`, `start` (launcher) |

Rules for every script:

- Runs on its own and explains itself with `--help`.
- Exits with a clear message when the feature it needs is not unlocked.
- Anything that spends money takes `--reserve` and never spends below it.

`nukeServers`, `justHacking`, `hwgwBatch`, `info` and the Bladeburner manager
replace broken or empty files. `getServers.js` and `serverInfo.js` stay.
`.vscode/settings.json` is removed: it published an auth token.

## Not included

Automatic augmentation buying. At Source-File 4 level 1 those functions cost 16x
RAM and do not fit together on a 128GB home.

## Approaches considered

1. **Separate scripts plus a launcher (picked).** Each can be run, read and
   killed on its own, and fits small RAM.
2. **One daemon that does everything.** Its RAM cost is the sum of every API it
   touches, which does not fit on 128GB.
3. **TypeScript with a build step.** Better checking, but the repo is plain `.js`
   and this would add a toolchain to maintain.

## Left to the builder

Thresholds, file layout inside `bitburner/`, and tests. BitNode 9 allows no
purchased servers, so `buyServers` must say so and exit there.
