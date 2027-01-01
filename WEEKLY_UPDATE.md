# Weekly update checklist

Everything that changes on the site when an NFL week finishes. Do this after
Monday night's game is final (Tuesday morning is safest, after Yahoo's stat
corrections).

- **Week N** is the week that just finished.
- **Week N+1** is the week coming up.

**This updates both sites.** The league site (`/`) and the beta (`/beta.html`)
share the News, Weekly Report, Track Trades, Waiver Wire, Superlatives,
SportsBook, Managers, Rivalries, Trading Cards, History Corner and Suggestion Box
pages. Write everything once, here.

**This is also the sync with Yahoo.** The league site mirrors the Yahoo league.
During games it shows ESPN's live points; after the games, the numbers entered
here are the final ones and replace ESPN's everywhere on it. My Team, Waivers,
Trades, Standings and Matchups there are built from these files, so a lineup, a
FAAB balance or a trade is only as current as the last update. (The beta runs its
own league and isn't affected.)

All data comes from Yahoo (league 55635). Always use each manager's real name,
never their Yahoo team name.

**What the site already does by itself** once a week's games are over: final
scores (from ESPN), the brackets and who moves on, the Most Points race, settling
side bets, and next week's matchups with last week's lineups. The steps below
replace ESPN's numbers and the carried-over lineups with Yahoo's, and add the
write-ups. ESPN's points can be up to about a point off Yahoo's, so a game closer
than a point waits for the week's file to be marked `"final"`.

After the regular season, also put the week's scores in `postseasonWeekPoints`
(`src/content/pointsRace.ts`) and `scores` (`src/content/postseason.ts`) to use
Yahoo's exact numbers. In the week's file, a placement game needs its `"place"`
(3, 5, 7 or 9) next to its `"bracket"`.

## 1. Scores and lineups

| File | What to change |
| --- | --- |
| `src/content/matchups/week-N.json` | Final scores and every player's points. Set `"status": "final"` and update `note` and `updated`. |

During the week the Matchups tab shows live ESPN points over these lineups; setting `"status": "final"` switches it back to the numbers in the file (Yahoo's official ones). If a lineup changes mid-week, update the week's file so live scoring follows the right players.
| `src/content/matchups/week-(N+1).json` | **New file.** Next week's matchups, lineups, and Yahoo projections, with `"status": "upcoming"`. Records and ranks come from the new standings. |
| `src/content/matchups/index.ts` | Import week N+1 as the current week. |
| `src/content/weekly/week-N.json` | **New file.** Final lineups with each player's points, projection, and stat line. The Weekly Report tab and the personal recaps are built from this. |
| `src/content/weekly/week-N.json` | Then run `npm run weekly:lines -- N` (after the week's matchups file is final). It gives every player a `line`: each stat that earned or cost him points, for the popup on his points. Most come from ESPN; the few it lists need their numbers typed in from their row on Yahoo's team page for the week. Run it again after typing them in. `npm test` fails until every line adds up to Yahoo's points. |
| `src/content/weekly/index.ts` | Add week N to the front of the list. |
| `src/content/history/history.json` | Append week N's six games and update `updated`. Rivalries, Managers, and trading-card career stats all read this. |

## 2. Standings and the Playoff Picture

| File | What to change |
| --- | --- |
| `src/content/standings.ts` | Nothing: the rows (W-L, points for and against, streak) and `STANDINGS_THROUGH_WEEK` are worked out from `history.json` (step 1). Check the Standings tab reads right. |
| `src/content/standings.ts` (`bubbleNotes`) | Rewrite the playoff race notes: who's clinched, who's on the bubble, who's eliminated, and what each team needs. Use the scenario numbers (step 6). |
| `src/content/schedule.ts` | Remove week N from `REMAINING_SCHEDULE`. |

Playoff odds (`src/content/odds.ts`), the "What needs to happen" scenarios,
seeds, and the trading-card rarities all recompute from the standings and
schedule. Nothing to edit, but read the new numbers for the news (step 6).

## 3. Trades (`src/content/trades.ts`)

- Update `TRADES_UPDATED` and the "Last updated" comment.
- Points since the trade are worked out from the weekly files (step 1) for every week from the trade's `fromWeek`, with byes from the NFL schedule. Only a week the weekly files can't answer needs typing in, in that player's `points` (`{ 15: 7.2 }`): one he spent on nobody's roster (dropped, a free agent), or one from before the weekly files started. `npm test` fails and names the player and week if one is missing.
- **Week 17's games just for fun don't count here.** A trade with Isaiah, Raymond, lanny or Jonathan in it has `toWeek: 16` and is final for both sides; its write-up already says so.
- A new trade: add it with `fromWeek` (its first full week) and the players each side got.
- Keep each trade's `writeUp` short (two or three paragraphs, plus the "If it never happened" one). Don't add a paragraph per week: update the running totals and only mention the big moments (an injury, a benching, a huge game, a re-trade). Refresh the `headline` if the story changed.
- "Record since trade" on the Trades tab updates on its own from history.
- "If this trade never happened" under each trade also updates on its own: each side's lineup rebuilt from the weekly files without the trade (`src/lib/trades/whatIf.ts`), the games it decided, and the record and seed without it. Each write-up has an "If it never happened" paragraph; if a new week flips a game or changes the story, update it to match the panel.

## 4. Waiver Wire (`src/content/waivers.ts`)

- Update `WAIVERS_UPDATED`, `CURRENT_WEEK`, and the "Last updated" comment.
- `weekPickups`: the top pickups of week N, by points for the team that added them.
- `seasonPickups`: nothing to add each week: each pickup's points come from the weekly files from its `fromWeek` (to its `toWeek` if he was dropped). A new pickup gets an entry with `fromWeek`; `earlier` holds points from weeks before the weekly files started.
- `managerWaiverRecords`: season pickup points, pickup counts, and FAAB spent for each manager.
- `waiverNotes`: refresh the callouts (leader, best week, best value, most active).
- `weekDrops`: points scored this week by players dropped for it, with where each one is now.
- `seasonDrops`, `managerDropRecords`: once the week's file and its moves (`public/seasons/2026-moves.json`, step 6b) are in, run `npm run weekly:drops -- N`. It adds everyone's points to `data/player-points.json` and prints both lists. Set `CUTS_THROUGH` in `src/content/cuts.ts` to N, and `npm test` names every number that moved.
- Rules:
  - Re-adding your own draft pick isn't a pickup.
  - A player added and dropped within a few minutes doesn't count.
  - A free agent dropped the same day he was added isn't a drop.
  - A player only counts for a week if he was on the roster at Sunday kickoff.

## 5. FAAB (`src/content/faab.ts`)

- Copy every manager's Waiver Budget from Yahoo's league Managers page into `FAAB_BALANCES`, and update `FAAB_UPDATED`.

## 6. News (`src/content/news.ts`)

Replace last week's articles. Keep the evergreen features at the bottom.

- **Week N recap** (`week-N-recap`): every game, the standings, and the playoff race. Set `recapWeek: N` so it links to the personal recaps.
- **Week N+1 preview** (`week-(N+1)-preview`): every matchup with Yahoo projections, bye-week problems, what's at stake, the series history, and top free agents.
- **Matchup of the Week** (`week-(N+1)-matchup-of-the-week`): the biggest game, with a pick.
- **Awards** (`week-N-awards`): top and lowest score, biggest blowout, closest game, luckiest win, unluckiest loss, player of the week, best player nobody had, and bench of the week.
- **Power Rankings** (`week-N-power-rankings`): ordered by all-play record, with playoff odds.
- **Waiver Wire** (`week-N-waiver-wire`): the best pickups and the drops that got away.
- Update the "Last updated" comment.

- **Season notes** (`season-notes`): refresh the numbers, the "N weeks in" title and the date.

## 6b. The rest of the site's writing

These used to be missed. Everything else on Rivalries, Managers and Trading Cards comes from the files above.

| File | What to change |
| --- | --- |
| `src/content/historyCorner.ts` | The points race line, the season points record pace, and the pickup counts (Moves on Yahoo's Managers page). The draft stories say which week they run through; redo them from Yahoo's player totals, all together, when there's time (the season's end at the latest). |
| `public/seasons/2026-moves.json` | Add the week's pickups and drops to `log` (date, manager, added, how, dropped), for the History tab in every player's window, the Managers page's best pickup and the All-time awards. Put in every move, not just the notable ones: a test follows each player from the draft and fails if a move is missing. |
| `src/content/pastRecords.ts` | Nothing until a finished season is added to `public/seasons`; then its test fails and shows the new records to put there. |
| `src/content/tradeHistory.ts` | Track Trades' all-time story: set `TRADE_HISTORY_THROUGH` to week N, then its test shows which numbers moved here and in History Corner's trade fleeces. |
| `src/content/cuts.ts` | Every manager's worst drop and the two drop awards, with History Corner's "worst drops ever" and "best players nobody had". After `npm run weekly:drops -- N` and `CUTS_THROUGH`, `cuts.test.ts` shows which numbers moved. |
| `src/content/cards.ts` | Any `flavor` line about a recent result (Daniel's is). |
| `src/content/superlatives.ts` | Point totals in `WAIVER_FLOPS` that have moved. Keep the ids. |

The Managers page works out each team's next game and its title or Toilet Bowl odds from `postseason.ts` and `postseasonWeekPoints`.

## 7. Personal recaps (`src/content/recaps.ts`)

- Set `RECAP_WEEK = N`. It needs `weekly/week-N.json` from step 1.
- Rewrite every manager's `headline`, `story`, and `mistakes` (the film room). Every manager needs at least one mistake.
- **Teams on a bye get a recap too.** Their lineups still score: put them in `weekly/week-N.json` under `teams` (all 12 teams every week) but not under `matchups`, and write their story like anyone else's.
- **GIFs:** every manager gets a personalized one that fits his week, in `gif` (a GIPHY link, or a direct link to an image). Isaiah picks them, so ask him for the 12 links before publishing and don't carry over last week's. A manager without one just gets no GIF.
- **Toilet Bowl punishment:** the Toilet Bowl's loser does the drunk NFL combine (drink a beer, then do the combine events). Every recap for a team still alive in the Toilet Bowl tells them to start training, and that week's Toilet Bowl losers get a toilet or combine-training GIF (toilets, running the 40, the beer).
- Isaiah keeps the default film room title.
- Managers who dismissed last week's recap get the new one on their next visit.
- **Pushing a new `RECAP_WEEK` live sends everyone's result notification** (who won, by how much, and a roast), and tapping it opens the recap. It goes out once per week, so have Yahoo's final scores in first.

**Week 17 only:** marking `week-17.json` `"final"` and pushing on or after Jan 5 starts Second Season (`/ss.html`) for everyone and sends its notification. It copies the rosters and lineups in that file, so have every team's final Yahoo roster in it, bench and IR included. Second Season's own results never go in the league's history, records or all-time series.

## 8. Roasts

Work these into the news, recaps, trades, waivers, and bubble notes. Keep them
harmless.

- **Isaiah:** under 200 lbs, "victim weight."
- **Ethan:** bald.
- **Chris:** real roasts: he complains too much, and he allegedly has a job but barely seems to work ("allegedly" works). Mix them up, and every now and then go over-the-top nice and supportive instead, laid on thick enough that it's obviously sarcastic.
- **Matthew:** first time ever making the playoffs.
- **lanny:** buys Pokémon cards.
- **Nicholas:** uses AI for every decision.
- **Jonathan:** PPR merchant who wishes the league were PPR (it isn't).
- **Andrew:** never checks his lineup, never picks anyone up, too into cars.
- **Noah:** cares more about his dynasty team.
- **Daniel:** sells and takes peptides (he credits them for everything). Retired: the worst-team-in-league-history jokes.
- **Zachary:** he's a cop now.
- **Raymond:** a mild insult every time, plus the occasional "Fuck Ray."

Trading cards (`src/content/cards.ts`) only need edits when a running joke
changes. Stats, seeds, and rarity update on their own.

## 9. Long missed field goals (fixed)

Nothing to do. Until Dec 20, 2026, Yahoo double-charged a missed field goal of 50+
yards (-2 instead of -1) because "Field Goals Missed 50+" overlapped "50-59" and
"60+", and Isaiah added +1 per miss by hand. He fixed Yahoo's scoring settings
on Dec 20, 2026, so every miss now costs -1 on Yahoo too.

## 10. Check it

Run `npm test`. Besides the usual tests, it checks every weekly file (12 managers, each once; starters
adding up to the team's score; the week number matching the file name), that every rostered player in
the newest week is on ESPN's player list (`npm run beta:players` refreshes it), and that every traded
player has points for every week since his trade. The tests that used to name the week read the newest
files now, so there's nothing to edit in them.
