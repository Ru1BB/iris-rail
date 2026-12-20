# `iris-rail` · Armor match review

Public ladder · Data retrieved 2026-12-20 · 1 completed set · 2 games

**Sets 0–0–1 · Games 1–1–0** (wins–losses–draws). Scores show `iris-rail` first.

**Review priority** · 1 loss with a higher final objective score. Check the closing ticks in the linked replays.

## Game order and spawns

| Sample | Games | W–L–D | Objectives |
| :--- | ---: | :---: | ---: |
| Game 1 | 1 | 1–0–0 | 2244–0 |
| Game 2 | 1 | 0–1–0 | 3400–67 |
| Spawn 0 | 1 | 0–1–0 | 3400–67 |
| Spawn 1 | 1 | 1–0–0 | 2244–0 |
| All games | 2 | 1–1–0 | 5644–67 |

Order and spawn are separate views of the same games. Both players act simultaneously. A spawn split alone cannot establish a map advantage.

## How games ended

| End condition | Games | W–L–D |
| :--- | ---: | :---: |
| Elimination | 2 | 1–1–0 |

## Draw vs `seeker` · [m_1d4a2b709bf4](https://api.battle.training/api/matches/m_1d4a2b709bf4)

`iris-rail` `iris-v1` (B) vs `seeker` `hill15-1211` (A). Combined objectives **5644–67**.

| Game | Swapped | Spawn | Result | Objectives | End condition | Ticks | Replay |
| ---: | :---: | ---: | :--- | ---: | :--- | ---: | :--- |
| 1 | No | 1 | Win | 2244–0 | Elimination | 1306 | [Watch](https://battle.training/watch?match=m_1d4a2b709bf4&game=1) · [JSONL](https://api.battle.training/api/replays/m_1d4a2b709bf4.jsonl?game=1) |
| 2 | Yes | 0 | Loss | 3400–67 | Elimination | 1648 | [Watch](https://battle.training/watch?match=m_1d4a2b709bf4&game=2) · [JSONL](https://api.battle.training/api/replays/m_1d4a2b709bf4.jsonl?game=2) |

Each bot won one game. The set was a draw regardless of the combined objective score.

**Game 2.** `iris-rail` was eliminated at tick 1648 with a 3333-point lead. Review the moments before the opponent’s first recorded kill at tick 650.

| Game | Kills by our bot (ticks) | Kills by opponent (ticks) |
| ---: | :--- | :--- |
| 1 | 400, 963, 1306 | None |
| 2 | None | 650, 1229, 1648 |

Counters for the entire set

| Bot | Shots | Hits | Damage dealt | Damage taken | Blocked | Refused | Timeouts | Exceptions |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `iris-rail` | 30 | 25 | 651 | 762 | 513 | 0 | 0 | 0 |
| `seeker` | 47 | 26 | 762 | 651 | 752 | 0 | 0 | 0 |

## Sources and limits

- [battle.training](https://battle.training/), retrieved 2026-12-20. Each set links to its public match data. Scores and kills are regrouped from `iris-rail`’s perspective.
- [Match rules](https://battle.training/docs/matchmaking) determine the result. The report uses the published winner fields. Replay links may expire.
- [Open standings](https://battle.training/data) are credited to battle.training under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This report links to replays without redistributing them.
- An em dash indicates unavailable data. Blocked counts are events. The report does not infer their causes.
- Excluded input rows — unfinished or failed 0, outside the public Armor ladder 0, other bots 0, duplicates 0.
