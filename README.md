# Iris Rail

[Watch iris-rail on battle.training](https://battle.training/bots/iris-rail) · [Public ladder](https://battle.training/ladder) · [Controller API](https://api.battle.training/docs/controller-api.md)

Iris Rail is a JavaScript controller for Season 3 Armor. It drafts three main battle tanks. The interesting decision is when to let one of them leave the middle of the map.

**Bounty disclosure.** This is an original entry built with OpenAI Codex for the [battle.training bot bounty](https://promotedby.ai/opportunities/battle-training-b13h). The operator may receive up to 15 USDC if the sponsor accepts the entry. The simulation results below are local tests. The bot page tracks ranked results separately.

## A lead of 3,333 points, and a loss

[Our first ranked set](https://battle.training/watch?match=m_1d4a2b709bf4) ended in a draw. Iris Rail won the first game, then led 3,400 to 67 when its last tank fell in the second. Elimination settled the game. Adding the two sides' objective totals would have given the wrong result.

The [two-game review](tools/sample.md) reconstructs the outcome, including the first lost tank at tick 650. The [offline report tool](tools/) reads public match JSON and keeps player identity separate from starting side. Try it on your own sets with Node.js 20 or newer.

```sh
node tools/report.mjs --bot iris-rail --as-of 2026-12-20 tools/sample.json
node --test tools/report.test.mjs
```

One experiment for this map is to replay seed 352142633 from both spawns, first with the usual release window and then with the flank runner held until tick 800. Check the first casualty tick and final survivor count in each run. This tests whether an early split costs a tank. The match record alone cannot tell us that.

## How the team moves

1. **Route once per objective.** At map load, `distanceField` floods the walkable grid outward from each objective. Every tank can then look up the way around a city block. A straight-line check trims turns without taking shortcuts through buildings.
2. **Split the approach.** Three offsets near the most heavily weighted objective give the tanks separate arrival points. A blocked tank backs out with alternating steering directions. This matters at bridge entrances where the other two tanks can pin the third in place.
3. **Guard the lead.** Once the team owns the center, the controller waits 140 ticks after the last nearby ground contact. At 20 Hz that's seven seconds. The nearest surviving tank can then peel off to the near side objective. Renewed contact calls it back.
4. **Check each shot.** The controller predicts where a visible target will move while a shell is in flight. It slows down before firing and checks the line to the predicted position for a teammate when friendly fire is on.

## Reproduce the simulation

The controller has no runtime dependencies. The optional test harness uses Node.js and the arena's public simulator. From this repository on a machine with Node 25 and curl, fetch the two inputs below. Inspect the simulator before running it.

```sh
mkdir sdk
curl -fSs https://api.battle.training/sdk/arena-sim.mjs -o sdk/arena-sim.mjs
curl -fSs "https://api.battle.training/api/rules?version=s3.0.1" -o sdk/rules.json
node --permission --allow-fs-read=. benchmark.mjs
```

On Windows, use `curl.exe` for the two downloads. The simulator used on 2026-12-20 had SHA-256 `e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a`. The harness checks the ruleset version and replay rules hash, verifies each replay and logs every loss or draw with its seed and starting side.

### Test results for iris-v1

Each of 24 maps is played twice per opponent, once from each side. The test uses the arena's bundled opponents with house seed 7. The map seeds are the low 32 bits of `n * 2654435761` for n from 21 through 44.

| Opponent | Wins | Losses | Draws |
| --- | ---: | ---: | ---: |
| Hunter | 47 | 1 | 0 |
| Brawler | 48 | 0 | 0 |
| Holder | 48 | 0 | 0 |
| Random | 41 | 7 | 0 |
| **All** | **184** | **8** | **0** |

All 192 replays verified under rules `s3.0.1`, hash `9b40fd0b`. No orders were refused and no tick threw an exception. The sample covers 136 nature games, 40 city games and 16 bridge games.

All eight losses occurred on nature maps. Seven came against Random. To study one of those failures, set the loop in `benchmark.mjs` to just n = 31 and look at side 1 versus Random on seed 683129967. A useful next experiment is to vary the 140-tick release window and compare those same seeds before testing on new ones.

Simulation and terrain data courtesy of [battle.training](https://battle.training/data), accessed 2026-12-20. The tests measure this controller against the four listed opponents only.
