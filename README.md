# Bitburner scripts

Scripts for [Bitburner](https://github.com/bitburner-official/bitburner-src) version 3.

## Getting them into the game

In the game's terminal:

```
wget https://raw.githubusercontent.com/sbesley04/BitburnerRepo/main/bitburner/pull.js bitburner/pull.js
run bitburner/pull.js
run bitburner/start.js
```

Everything goes into a `bitburner` folder, so it never replaces your other
scripts. Run `pull.js` again to update. To try a branch that is not merged yet,
put its name in the `wget` address and add `--branch <name>` to `pull.js`.

`start.js` starts whatever fits your RAM and is unlocked, and says why it left
the rest out. Every script also works on its own. Add `--help` to see what it
does and its options, or `--tail` to open its log.

## Scripts

RAM is with Source-File 4 level 1, which matters only for `crime.js`: level 3
makes it much cheaper.

### Earning now

| Script | What it does | RAM |
| --- | --- | --- |
| `solveContracts.js` | Finds and solves all 30 kinds of coding contracts | 17.0 GB |
| `spendHashes.js` | Sells hashes, or spends them on contracts, Bladeburner and more | 3.9 GB |
| `hacknetManager.js` | Buys the Hacknet upgrade that pays off soonest | 7.7 GB |
| `gangManager.js` | Recruits, trains, equips and ascends members, and takes territory | 38.7 GB |
| `bladeburnerManager.js` | Picks actions, spends skill points, does black ops | 81.1 GB |
| `sleeveManager.js` | Recovers sleeves, gives them jobs and augmentations | 38.2 GB |

### Hacking

| Script | What it does | RAM |
| --- | --- | --- |
| `nukeServers.js` | Gets root access everywhere it can | 2.2 GB |
| `justHacking.js` | Simple hacker for when RAM is short | 6.0 GB |
| `hwgwBatch.js` | Batch hacker for when you have a few hundred GB | 8.0 GB |
| `buyServers.js` | Buys and upgrades cloud servers | 5.8 GB |
| `xpGrind.js` | Turns free RAM into hacking experience | 5.6 GB |
| `shareRam.js` | Shares free RAM to speed up faction work | 4.6 GB |

### Extras

| Script | What it does | RAM |
| --- | --- | --- |
| `stockTrader.js` | Trades stocks, with or without 4S data | 37.4 GB |
| `goPlayer.js` | Plays IPvGO for its bonuses | 9.6 GB |
| `crime.js` | Commits the best crime, or lowers karma for a gang | 91.1 GB |

### Tools

| Script | What it does | RAM |
| --- | --- | --- |
| `start.js` | Starts everything that fits and is unlocked | 6.8 GB |
| `info.js` | Live dashboard | 13.4 GB |
| `targets.js` | Table of the best servers to hack | 2.6 GB |
| `findServer.js` | Shows how to connect to a server | 2.0 GB |
| `killAll.js` | Stops every script on every server | 2.4 GB |
| `pull.js` | Downloads these scripts from GitHub | 1.6 GB |
| `getServers.js` | Lists all servers | 1.8 GB |
| `serverInfo.js` | Saves a snapshot of all servers to `/data/gameSnapshot.json` | 4.8 GB |

## Good to know

- Scripts that spend money take `--reserve`, such as `--reserve 500m` or
  `--reserve 2b`, and never go below it.
- `stockTrader.js` invests everything above its reserve, which starves the other
  scripts of cash. `start.js` therefore gives it a reserve of half your money.
- `crime.js` and `bladeburnerManager.js` interrupt each other unless you own The
  Blade's Simulacrum, so run only one of them. They also stop other work, and a
  graft that is stopped does not refund you. To keep `start.js` from starting
  one, add for example `--skip bladeburnerManager`.
- `start.js` replaces `justHacking.js` with `hwgwBatch.js` when you run it with
  512 GB or more, not counting Hacknet servers.
- `bladeburnerManager.js` does black ops when they are at least 95% likely to
  work. It never destroys the BitNode. Use `--no-black` to leave them alone.
- `gangManager.js` ascends members when they come out clearly stronger. That
  costs gang respect, so respect drops at first.

## Tests

```
node --test 'tests/*.test.mjs'
```
