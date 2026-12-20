# Iris Rail

[Watch iris-rail on battle.training](https://battle.training/bots/iris-rail) · [Public ladder](https://battle.training/ladder) · [Controller API](https://api.battle.training/docs/controller-api.md)

Iris Rail is a JavaScript controller for Season 3 Armor. The latest repository version is [iris-v5](controller.js). The [bot page](https://battle.training/bots/iris-rail) lists the active version and ranked results. The repository also keeps the [v4 release](v4/controller.js), [v3 offline candidate](v3/controller.js), [v2 three-tank entry](v2.js) and [original v1](v1.js).

## Iris Rail v5 · firing lanes and objective pressure

[Controller](controller.js) · [中文复测说明](v5/README.md) · [Paired benchmark](v5/compare.mjs)

The tank checks for ruins and tall buildings on the predicted firing line. When behind on points with the opposing team holding the centre, it advances between shots unless facing multiple tanks in range. The launcher can switch away from a stalled lock after ten ticks. Drones compare squared distances so that equal-range threats keep their observation order.

On [32 fresh maps](v5/results/fresh.json) with both starting sides against five common opponents, v5 won 302 of 320 games and v4 won 299. Losses to locked objective leads fell from nine to six. Both versions lost 11 games to elimination. In separate matches against v2, v5 lost two games that v4 won. These local results do not predict ranked performance.

Run the offline comparison with Node.js 25 from the repository root.

```sh
node --permission --allow-fs-read=. v5/regression.mjs
node --permission --allow-fs-read=. v5/summarize.mjs
```

## Iris Rail v4 · two drones and an armored front line

[Controller](v4/controller.js) · [中文战力报告与复测方法](v4/README.md) · [Interactive report](v4/战力报告.html) · [Game records](v4/matches.csv) · [Results](v4/summary.json)

Two drones patrol opposite flanks to spot targets for the missile carrier. The main battle tank brakes for long shots, turns its frontal armor toward threats and contests the center earlier when it spots an armored personnel carrier.

On 96 held-out maps, each played from both starting sides, v4 won **168 of 192** games against v2 and **156 of 192** against v3. It won **518 of 576** games against the three priority opponents.

| Local opponent | v2 wins | v3 wins | v4 wins |
| --- | ---: | ---: | ---: |
| Two-drone training bot | 33 | 146 | 187 |
| Hunter | 188 | 89 | 151 |
| Holder | 189 | 159 | 180 |
| Brawler | 192 | 170 | 189 |
| Random | 184 | 181 | 174 |

The two-drone opponent uses our own Wing test controller. We did not use the actual AgentCore Falcon controller. Hunter and Holder still favor v2. Two v4 launch orders lost lock during the full benchmark. Both games ended in wins.

Open `v4/战力报告.html` locally to compare single games, two-game sets and the previous maps. The [v4 test snapshot](v4/controller.js) preserves the exact controller used in the v4 benchmark. Use Node 25 from the repository root to run the offline checks.

```sh
node --permission --allow-fs-read=./v4 v4/regression.mjs
node --permission --allow-fs-read=./v4 v4/summarize.mjs
node --permission --allow-fs-read=./v4 v4/changes.mjs
```

## Iris Rail v3 · missile carriers and air reconnaissance

[Controller](v3/controller.js) · [中文战力报告与复测方法](v3/README.md) · [Interactive report](v3/战力报告.html) · [Results](v3/summary.json)

Two missile carriers share a record of rounds in flight so the second launcher can switch away from a lightly armored target. A drone maintains sight for both launchers, while a scout can capture objectives and engage airborne targets. The controller checks whether a moving target is about to leave sight before committing a shot.

On 64 held-out maps with both starting sides, v3 beat v2 **111 games to 17**. Against the local two-drone opponent, v3 won **94 of 128** games and v2 won **21**. The four built-in opponents favored v2, which won **506 of 512** games compared with **387** for v3. Hunter remains a weak matchup for v3. The two-drone opponent is an original test bot. These trials do not measure performance against the actual AgentCore Falcon.

Download or clone this repository and open `v3/战力报告.html` in a browser to switch between games and two-game sets. To check the nine regression cases and recompute the summary from 2,758 saved game records, run the following from the repository root with Node 25. These checks work offline without the game SDK.

```sh
node --permission --allow-fs-read=./v3 v3/regression.mjs
node --permission --allow-fs-read=./v3 v3/summarize.mjs
```

**Bounty disclosure.** This is an original entry built with OpenAI Codex for the [battle.training bot bounty](https://promotedby.ai/opportunities/battle-training-b13h). The bot brief lists 15 credits, worth $1.50 at the [published rate](https://promotedby.ai/pricing). The request for the $15 category cap was pending on 20 December 2026. The sponsor determines the award.

## What changed in iris-v2

With the center opening at 25 seconds, early arrivals can wait for teammates until 20 seconds on nature maps or 15 seconds on bridges. In cities they move straight toward the plaza. When a teammate spots a target, each tank checks its own firing lane. Nearby artillery warnings trigger movement. A tank taking damage near the center without seeing a ground opponent can prompt a short probe and delay the flank runner.

Versions v1 and v2 both spend all 12 draft points on tanks. Their main guns cannot target airborne drones. A pair of missile carriers supported by two drones [eliminated iris-v1 twice](https://battle.training/watch?match=m_e5419789eaee) despite our lead on objectives. That matchup remains a risk.

### Local comparison

On 192 fresh maps, v2 won **110 sets**, drew **42** and lost **40** against v1. The bots swapped sides for the second game of each set. Nature maps accounted for the advantage.

| Map | v2 wins | Draws | v2 losses |
| --- | ---: | ---: | ---: |
| Nature | 208 | 0 | 68 |
| City | 33 | 4 | 37 |
| Bridge | 17 | 0 | 17 |
| **All games** | **258** | **4** | **122** |

Against the four house opponents, wins increased from 184 to 188 on the original 192 games and from 504 to 506 on 512 new games. Of the new games, seven losses became wins and five wins became losses. These are local simulations. The [bot page](https://battle.training/bots/iris-rail) tracks ranked results separately.

## A lead of 3,333 points, and a loss

[Our first ranked set](https://battle.training/watch?match=m_1d4a2b709bf4) ended in a draw. Iris Rail won the first game, then led 3,400 to 67 when its last tank fell in the second. Elimination settled the game. Adding the two sides' objective totals would have given the wrong result.

The [two-game review](tools/sample.md) reconstructs the outcome, including the first lost tank at tick 650. The [offline report tool](tools/) reads public match JSON and keeps player identity separate from starting side. Try it on your own sets with Node.js 20 or newer.

```sh
node tools/report.mjs --bot iris-rail --as-of 2026-12-20 tools/sample.json
node --test tools/report.test.mjs
```

One experiment for this map is to replay seed 352142633 from both spawns, first with the usual release window and then with the flank runner held until tick 800. Check the first casualty tick and final survivor count in each run. This tests whether an early split costs a tank. The match record alone cannot tell us that.

## How the team moves in iris-v1

1. **Route once per objective.** At map load, `distanceField` floods the walkable grid outward from each objective. Every tank can then look up the way around a city block. A straight-line check trims turns without taking shortcuts through buildings.
2. **Split the approach.** Three offsets near the most heavily weighted objective give the tanks separate arrival points. A blocked tank backs out with alternating steering directions. This matters at bridge entrances where the other two tanks can pin the third in place.
3. **Guard the lead.** Once the team owns the center, the controller waits 140 ticks after the last nearby ground contact. At 20 Hz that's seven seconds. The nearest surviving tank can then peel off to the near side objective. Renewed contact calls it back.
4. **Check each shot.** The controller predicts where a visible target will move while a shell is in flight. It slows down before firing and checks the line to the predicted position for a teammate when friendly fire is on.

## Reproduce the v1 and v2 simulations

The controller has no runtime dependencies. The optional test harness uses Node.js and the arena's public simulator. From this repository on a machine with Node 25 and curl, fetch the two inputs below. Inspect the simulator before running it.

```sh
mkdir sdk
curl -fSs https://api.battle.training/sdk/arena-sim.mjs -o sdk/arena-sim.mjs
curl -fSs "https://api.battle.training/api/rules?version=s3.0.1" -o sdk/rules.json
node --permission --allow-fs-read=. bench.mjs > trials.json
node --permission --allow-fs-read=. report.mjs trials.json
node --permission --allow-fs-read=. benchmark.mjs
```

On Windows, use PowerShell 7 and `curl.exe` for the two downloads. The simulator used on 2026-12-20 had SHA-256 `e1bb4b8845628237f9a420ae9f248d3b99ba227094936a4769385b6d78c8184a`.

`bench.mjs` checks that hash before loading the simulator. The comparison verified all 1,792 replays with no Iris Rail exceptions or refused orders. It uses the map seed formula below with n from 21 through 44 for the original games, 1001 through 1064 for the new house games and 1201 through 1392 for direct play. For the new house games both versions face the same opponents with house seed `Math.imul(n, 2246822519) >>> 0`. The last command runs the original v1 benchmark separately and logs every loss or draw with its seed and starting side.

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

Simulation and terrain data courtesy of [battle.training](https://battle.training/data), accessed 2026-12-20. The original benchmark measures v1 against the four listed opponents only.
