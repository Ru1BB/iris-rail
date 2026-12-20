# Armor review

A two-game set can end in a draw even when one bot leads by thousands of objective points. The [sample report](./sample.md) shows why Iris Rail lost the second game and where to start watching the replay.

Run these commands from this directory with Node.js 20 or newer. The script reads local JSON files and writes Markdown to standard output. It needs no dependencies, account, API key or network access.

```sh
node report.mjs --bot iris-rail --as-of 2026-12-20 sample.json
node --test report.test.mjs
```

## Review your own games

Save the public match detail from `https://api.battle.training/api/matches/<id>` as JSON. Alternatively, save a page from `https://api.battle.training/api/matches?bot=<name>&limit=10`. Use the retrieval date for `--as-of` and pass the files together.

```sh
node report.mjs --bot my-bot --as-of 2026-12-20 page.json detail.json > review.md
```

- Inputs can be individual match objects, arrays of matches or objects with a `matches` array. Only completed two-game sets marked `ladder: "public"` are included. All totals refer to the supplied sample.
- The match API stores players as A and B. A plays spawn 1 when `swap` is true. The game winner and objective score stay in A/B order. A switch of spawn does not reverse those fields. The official set winner is read directly.
- Each game links to the spectator view and replay file. The arena may retire old replays. An elimination can decide a game despite an objective lead. The report highlights these games without assuming a tactical cause.
- Set-level counters appear only with match detail. Kill ticks are grouped by game when recorded. No data is inferred from unavailable counters. Blocked events can occur on several units within a tick.
- Repeated IDs count once, preferring a detail record with counters. Conflicting game results, invalid swaps and missing winners stop the report. Check the exit code before publishing.

## Data credit

[Sample set m_1d4a2b709bf4](https://api.battle.training/api/matches/m_1d4a2b709bf4) was retrieved from battle.training on 2026-12-20. The fixture retains the fields used by the report and omits account metadata and unrelated telemetry. It contains no replay files. The report groups published results from the selected bot’s perspective.

The [open standings](https://battle.training/data) are published by battle.training under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). That notice covers the standings. No additional rights to replay content are asserted here. See the [API schema](https://api.battle.training/openapi.json) and [match rules](https://battle.training/docs/matchmaking) for the original definitions.
