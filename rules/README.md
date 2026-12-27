# League rules

The league's rules, copied from Yahoo (**League → Settings**, league 55635) on
Dec 18, 2026, plus the house rules that aren't in Yahoo. The scoring tables are
also in [`scoring.json`](scoring.json), which the live scorer
([`src/lib/live/scoring.ts`](../src/lib/live/scoring.ts)) reads. If the league
changes a setting, update both files.

## League

| Setting | Value |
| --- | --- |
| Teams | 12, head-to-head, scoring from Week 1 |
| Roster | QB, WR, WR, RB, RB, TE, W/R/T, K, DEF, 5 BN, 1 IR |
| Fractional / negative points | Yes / Yes |
| Bench players locked | No |
| Keeper league | Yes |
| Waivers | FAB with a continual rolling list tiebreak (the list only moves when it breaks a tie); 2-day waiver period; weekly waivers run game time to Tuesday. In the beta: once a player's team kicks off he's on waivers until Tuesday at 11:59 PM Mountain, and a dropped player always gets at least 2 days (dropped Monday, he clears Wednesday night). Second Season's first waivers clear the Thursday after the keep-7 cut; after that, Tuesday night as well |
| Injured free agents | Can go straight to the IR slot |
| Post-draft players | Follow waiver rules |
| Acquisitions | No limit per week or per season |
| Trades | No season limit; deadline Nov 28, 2026; draft picks can be traded; commissioner reviews, 2-day reject window |
| Playoffs | 6 teams, Weeks 15–17 (ends Monday, Jan 4); higher seed wins ties; reseeding on |
| Postponed games | Players get injured status |

## House rules

- **Playoffs:** the top 6 make it. Seeds 1–2 get a first-round bye. Round 1 is 3 vs 6 and 4 vs 5.
- **Toilet Bowl:** the bottom 6 play it. Round 1 is 7 vs 10 and 8 vs 9, and seeds 11–12 get a first-week bye.
- **Placement games:** teams out of a bracket play for their final place. Week 16: 5th (playoff Round 1 losers) and 7th (Toilet Bowl Round 1 winners). Week 17: 3rd (semifinal losers) and 9th (Toilet Bowl Round 2 winners).
- **Most Points prize:** the most total points from Week 1 through Week 17 gets their league dues back. Bye weeks count. The league's season points record is counted the same way.
- **Kicker fix (no longer needed):** until Dec 20, 2026, Yahoo charged a missed 50+ yard field goal twice (−2 instead of −1), because "FG Missed 50+" overlapped its own 50–59 and 60+ categories, and the commissioner added +1 per miss with **Commissioner → Edit Team Points**. The commissioner fixed Yahoo's scoring settings on Dec 20, 2026, so every miss is −1 on Yahoo too. Yahoo then rescored the earlier weeks the same way, players and team totals alike (no result changed); the site's weekly files and history were brought in line with it on Dec 24, 2026. Live scoring on the site always used −1.

## Scoring

Not PPR: receptions are worth nothing. First downs are worth 0.5.

### Offense

| Stat | Points |
| --- | --- |
| Passing yards | 1 per 25 yards (0.04 per yard) |
| Passing TD | 4 |
| Interception thrown | −1 |
| Rushing yards | 1 per 10 yards |
| Rushing TD | 6 |
| Receiving yards | 1 per 10 yards |
| Receiving TD | 6 |
| Rushing first down | 0.5 |
| Receiving first down | 0.5 |
| Return yards | 1 per 25 yards |
| Return TD | 6 |
| 2-point conversion | 2 |
| Fumble lost | −2 |
| Offensive fumble return TD | 6 |

### Kickers

| Stat | Points |
| --- | --- |
| Field goal yards (made) | 1 per 10 yards (a 45-yarder is 4.5) |
| Field goal missed, any distance | −1 |
| PAT made | 1 |
| PAT missed | −1 |

### Defense / special teams

| Stat | Points |
| --- | --- |
| Sack | 1 |
| Interception | 3 |
| Fumble recovery | 2 |
| Touchdown | 6 |
| Safety | 4 |
| Blocked kick | 3 |
| Kickoff or punt return TD | 8 |
| 4th-down stop | 2 |
| Tackle for loss | 0.5 |
| Three-and-out forced | 0.5 |
| Extra point returned | 2 |

| Points allowed | Points |
| --- | --- |
| 0–6 | 0 |
| 7–13 | −1 |
| 14–20 | −2 |
| 21–27 | −3 |
| 28–34 | −4 |
| 35+ | −5 |

| Yards allowed | Points |
| --- | --- |
| Under 300 | 0 |
| 300–399 | −2 |
| 400–499 | −3 |
| 500+ | −5 |

## How live scoring reads the stats

Live points come from ESPN (see the README's League data section). Yahoo
doesn't publish its exact definitions, so these were checked against Yahoo's
own points for every rostered player in Weeks 10–14 (720 player-weeks). Apart
from the kicker fix above and the fumble rule below, all but five defenses
matched; those five are off by 0.5 to 1 point (see the end of this section).
When a play is overturned on review, the ruling after the review counts.
Each game is scored again a few hours after it ends and again at 6 pm Eastern
on Tuesday for the NFL's stat corrections. If a correction changes a finished
beta week, every manager sees an alert saying which player, which stat and
whose score changed.

- **First downs:** a carry or catch that gains the yards needed, or scores a TD. It still counts if the player fumbles afterward, even if the other team recovers. It doesn't count if a penalty on the same play takes it back (offensive holding behind the line to gain); with any other accepted penalty it counts only if his team's next snap is a 1st down. On a catch pitched back on laterals, the receiver gets the first down if the whole play reaches the line to gain. Yahoo doesn't count a first down on a play the player fumbles away, so those players run 0.5 higher here (Omarion Hampton in Week 15: 5.6 here, 5.1 on Yahoo).
- **Negative yards** count: a catch for −1 yard is −0.1.
- **2-point conversions:** the passer and the player who scores each get 2.
- **Blocked field goals** count as a missed field goal for the kicker. Missed-kick distance is the distance ESPN gives for the attempt.
- **Points allowed** leaves out TDs scored by the opponent's defense or special teams, such as pick-sixes, return TDs and blocked-kick returns.
- **Three-and-outs:** an opponent drive of 3 or fewer offensive plays that ends in a punt.
- **4th-down stops:** the opponent's failed 4th-down tries.
- **Fumble recoveries:** the opponent's fumbles lost, except one that goes out of the end zone for a touchback (nobody recovered it).
- **Defensive TDs:** interception, fumble and blocked-kick return TDs, counted player by player. A kickoff or punt return TD scores only as a return TD (8), not also as a defensive TD.
- **Blocked extra point returned for 2:** +2 for the defense that returns it.
- **Not yet explained:** five defenses in Weeks 12–14 differ from Yahoo by 0.5 to 1 point (Broncos in Weeks 12 and 13, Bills in Week 13, Ravens and Raiders in Week 14), probably from how tackles for loss or three-and-outs are counted.
