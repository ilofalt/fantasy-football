# ff.isaiahofalt.com

Fantasy football site for Isaiah Ofalt. Live at [ff.isaiahofalt.com](https://ff.isaiahofalt.com).

## Stack

- [Next.js](https://nextjs.org) (App Router), built as a static export (`output: "export"` in `next.config.mjs`) — no server, just static HTML/CSS/JS
- [Material UI](https://mui.com) for components and theming (six colorways from the Colors menu in the header, or "Match my phone": Daylight or Night game to follow the phone's light or dark setting; see COLORWAYS in src/theme.ts)
- TypeScript

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Other scripts:

- `npm run build` — production build, outputs static files to `out/`
- `npm run start` — serve the built `out/` folder locally (static export doesn't support `next start`)
- `npm run lint` — ESLint
- `npm run format` — Prettier over the code (`npm run format:check` only reports). Data JSON and Markdown are left alone.
- `npm run test` — Jest unit tests
- `npm run test:e2e` — Playwright end-to-end tests against the built `out/` folder
- `npm run deploy` — build, sync to S3, invalidate CloudFront (manual fallback; normally CI does this)

## Infrastructure

Hosting is AWS: S3 (private bucket) behind CloudFront (CDN + HTTPS), with Route 53 for DNS and ACM for the TLS certificate. Everything is defined as Terraform in [`infra/`](infra/), with state stored remotely in S3 (same state bucket as [isaiahofalt-website](https://github.com/ilofalt/isaiahofalt-website), separate key).

This stack does **not** own the `isaiahofalt.com` Route 53 hosted zone or the account's GitHub OIDC provider — both belong to the isaiahofalt-website stack and are looked up here as data sources. This stack only adds the `ff` records, its own certificate, bucket, distribution, and the two roles GitHub Actions uses.

Every push to `main` applies it, after the site deploys (the `infra` job in [`deploy.yml`](.github/workflows/deploy.yml)). Two things still need `terraform apply` on your own computer: anything that deletes or replaces a resource (the job stops without applying), and changes to the GitHub Actions roles ([`infra/github-oidc.tf`](infra/github-oidc.tf), [`infra/github-terraform.tf`](infra/github-terraform.tf)). Commit what you apply by hand, or the next push undoes it. By hand:

```bash
npm run build:lambda   # bundles the Lambdas into infra/build/
cd infra
terraform init
terraform plan
terraform apply
```

- **Lambdas:** `fantasy-football-auth` answers the API, `fantasy-football-tick` runs the beta's every-minute check (settling waivers, trades and weeks, and watching live points) with a 60-second limit, and `fantasy-football-scoreboard` scores live games. Auth and tick share one bundle.
- **Database:** one DynamoDB table (`fantasy-football-auth`) with point-in-time recovery (restore to any second in the last 35 days) and deletion protection. Each league's box scores are saved one item per week (`BETA#BOXES#<week>`), so a season never nears DynamoDB's 400 KB item limit.
- **Alarms** ([`infra/alerts.tf`](infra/alerts.tf)): any Lambda error, the tick failing two minutes in three, and live points more than 5 minutes old while a game is on. They go to the `fantasy-football-alerts` SNS topic; to get them by email, put `alert_email = "you@example.com"` in `infra/terraform.tfvars` (not committed) and apply on your own computer (after that the `infra` job keeps the address in use), then confirm the email AWS sends.
- **Season settings** (the year, regular-season length, Second Season's dates) are in [`src/lib/season/config.ts`](src/lib/season/config.ts).

## The league site and the beta

The league site (`/`) and the beta (`/beta.html`) are one app, [`src/components/beta/BetaApp.tsx`](src/components/beta/BetaApp.tsx), over two leagues:

- **League site:** the real Yahoo league, read-only, open to everyone (My Team, Players, Waivers, Trades and the chat need a login). [`LeagueSource`](src/components/beta/LeagueSource.tsx) builds the league from the weekly files ([`src/lib/league/state.ts`](src/lib/league/state.ts)). Live points come from ESPN; Yahoo's numbers replace them in the weekly update. Anything that changes the league is wrapped in [`YahooLock`](src/components/beta/YahooLock.tsx), which greys it out and says to use Yahoo. Wrap any new one too.
- **Beta:** its own league, with every move working (see Yahoo replacement beta).

`useBeta().league` is set on the league site and null in the beta, for the few places they differ. The league chat is shared.

- **Share links:** a copy-link button ([`Permalink`](src/components/Permalink.tsx)) copies `/s/<tab>/<item>.html`, a page built for that item ([`src/app/s`](src/app/s)). It carries the item's own title, summary and picture (`/og/<tab>/<item>.png`, drawn at build time by [`src/app/og`](src/app/og)), so a text or chat previews the story, trade or award, and it opens the league site at the item. The items are listed in [`src/lib/share/items.ts`](src/lib/share/items.ts). A new copy-link button needs an item there (a test checks the fixed ones), or `share={false}` (sports book bets, which live on the server). Share pages exist only in the built site, not under `npm run dev`.

- **Release notes:** [`src/content/releaseNotes.ts`](src/content/releaseNotes.ts) lists what changed in each release, one list for the league site and the beta and one for Second Season. They're on the League tab under League office, and a pop-up shows each logged-in manager the ones since he last closed it ([`ReleaseNotes.tsx`](src/components/beta/ReleaseNotes.tsx)). Every push that changes the app adds a release; the rules are in [`AGENTS.md`](AGENTS.md).

- **Action log** (the beta and Second Season, League → League office): every move a manager makes and everything that happens to his team, plus final scores, refusals and account activity (logins and password changes, with the type of device but no address). Moves are worked out by comparing the league before and after each save ([`src/lib/beta/actions.ts`](src/lib/beta/actions.ts)). Entries are saved in the same transaction as the move, and within a minute they're also in the waiver records' bucket under `actions/`, where nobody can change or delete them for a year ([`lambda/auth/actions.ts`](lambda/auth/actions.ts)). Any new save of the league or a bet has to pass its entries along.

- **Second Season (SS Beta):** the same app again at `/ss.html`, over its own league and chat (see Second Season).

## League data

Lineups, matchups, standings and write-ups come from Yahoo by hand each week
([`WEEKLY_UPDATE.md`](WEEKLY_UPDATE.md)). The league's settings and scoring are
in [`rules/`](rules/README.md).

### Live scores (ESPN)

During games the Matchups tab shows live points calculated from ESPN's stats
with the league's own scoring ([`rules/scoring.json`](rules/scoring.json)):

1. A Lambda ([`lambda/scoreboard/handler.ts`](lambda/scoreboard/handler.ts)) runs every minute on an EventBridge schedule. Most runs just read ESPN's scoreboard and stop. While a game is on, or finished in the last few hours, it fetches each started game's box score and play-by-play from ESPN's public (unofficial) API and scores every player and defense ([`src/lib/live/scoring.ts`](src/lib/live/scoring.ts)).
2. It writes the result to `data/live-points.json` in the site bucket (5-second cache).
3. While a game is on, the run doesn't stop there: it checks ESPN's scoreboard every 5 seconds for about 45 seconds, re-reads only the games that moved ([`lambda/scoreboard/espn.ts`](lambda/scoreboard/espn.ts), `quickScorer`), and when a score, a game's state or anyone's points change it writes the file and sends just what changed ([`src/lib/live/diff.ts`](src/lib/live/diff.ts)) to every open page over the WebSocket. A play reaches the page seconds after ESPN has it.
4. Every page (league site, beta and Second Season) shares one copy of the points ([`src/lib/live/liveStore.ts`](src/lib/live/liveStore.ts)) over one WebSocket ([`src/lib/push/socket.ts`](src/lib/push/socket.ts)). It applies each change; if it missed one, it loads the file again. With no connection (the local test servers, or while it reconnects) it checks the file every 30 seconds. If a game is on and nothing has come for 75 seconds, it loads the file, and reconnects if the file had moved on. A page closes its connection after a minute in the background and catches up when it's opened again.
5. The page lays the points over the week's lineups from `src/content/matchups/week-N.json` ([`src/lib/live/apply.ts`](src/lib/live/apply.ts)). Lineups still come from the weekly file, so a lineup change after it's written won't show until the next update. Once the week's file is marked `"final"`, Yahoo's numbers in it win.

Points never drop off because of a problem at ESPN ([`src/lib/live/keep.ts`](src/lib/live/keep.ts)). If ESPN fails, or answers with part of a game, no games, or the wrong week, the last good points stay until it gives a full answer. A real change, like a stat correction, still lowers a score. `data/season-points.json` follows the same rule, and season totals come from it, not from ESPN's stats list. The reason is in the scoreboard Lambda's log whenever points are held.

`npm run live:check` checks the live site before a game day without logging in or changing anything ([`scripts/live-check.mjs`](scripts/live-check.mjs)): every version connects, and a made-up change slipped into the Matchups tab's connection shows up at once.

ESPN's box score refreshes about every 5 seconds; the play-by-play (first downs, field goal distances, 2-point conversions) about every 3 minutes, so those bonus points can lag the rest. Points can differ from Yahoo's by a little until Yahoo's stat corrections settle.

The Lambdas deploy with the site: every push to `main` builds them and updates any whose code changed (see Deployment). Infrastructure changes in `infra/` go out with the same push, and leave the Lambdas' code alone.

To rebuild a past week's file, invoke the function with `{"week": 15}` (or `{"force": true}` for the current week).

The deploy sync excludes `data/*` so deploys never delete the live points.

The old Yahoo API path (`scripts/yahoo-auth.mjs`, `lambda/scoreboard/yahoo.ts`, `npm run scoreboard:local`) is still in the repo but no longer used by the Lambda.

## Second Season

The **SS Beta** button opens `/ss.html`: a 12-man guillotine bracket over the real NFL playoffs, and a trial run of the app for next year. The bracket is drawn at random (`ss.draw`), and everyone plays in the Wild Card round: 1 vs 12, 2 vs 11 and so on. Lose your matchup and you're out (`ss.gone`): your whole team goes to waivers. The exception is the Wild Card round, where the 2 losers with the most points go through with the 6 winners. Those 8 are seeded by that round, winners first (`ss.seeds`), and play a fixed bracket from there. The 2 losers swap places if one would otherwise meet the manager who just beat them. A pop-up explains it the first time each browser opens the page (`SecondWelcome`). It's the beta's pages and engine with `state.ss` set, so changes to the look or to a shared page apply to it too. `useBeta().second` is true there.

- [`src/lib/beta/rules.ts`](src/lib/beta/rules.ts): what differs per league. Use `rulesOf(state)`, `weekName` and `liveNow` instead of the constants in `types.ts`. [`src/lib/beta/second.ts`](src/lib/beta/second.ts): the draw, the cut to 7, scoring, knocking out losers, eliminated NFL teams, the bye bench and FAAB bonuses. A round's result is final when it closes; later stat corrections don't change it, because the loser's players are already on waivers.
- Its data is `SS#STATE` and `SS#CHAT`, served by `/api/ss/*` ([`lambda/auth/second.ts`](lambda/auth/second.ts)), which runs the beta's code on a store of its own. Weeks 19-22 are the four rounds; ESPN's week 4 is the Pro Bowl.
- Eliminated players: until the NFL's regular season ends, `ss.field.out` has the teams ESPN's standings mark as out of contention (checked every 30 minutes); after it, any team not in `ss.field.teams`; then `ss.out` as teams lose. Use `eliminated(state, player)`. They show as "Eliminated" on a roster, and are off waivers and the Players list otherwise.
- The lineup is QB, RB, WR, TE, FLEX, K and DEF: 7 spots, plus 1 IR spot for a player listed as Out (kept at the cut on top of the 7, never scoring there), and as many NFL teams play each round as there are managers left, so everyone can start one of each. Yahoo lineups have two more starters (2 RB, 2 WR), so when it starts, each team's highest season scorers among them keep the spots and the rest are benched for its manager to choose from. A league saved with the old superflex lineup moves over by itself (`newSpots`) and gets its Yahoo kickers and defenses back once (`addKickers`).
- **It never counts in the league's history.** Its results stay in `SS#STATE`: don't add them to `src/content/history`, the records, the all-time series, trading cards or recaps.
- There's one Second Season. The commissioner can start it any time, from the current Yahoo rosters. On or after Jan 5, 2027, once the Week 17 file is marked `"final"`, every team gets its final Yahoo roster (`rollOver`); the bracket, the chat, earned FAAB, waiver claims and picks for players still on the team stay, and trades and drops made before then don't. Keep-7 picks are due Tuesday, Jan 12 at 11:59 PM Mountain (`SECOND_SEASON.keepDay`), two days after the NFL's last regular-season game. Nobody's bench is dropped before that.
- From the start every NFL player is on waivers, so there are no free agents: managers put in claims and rank them any time, and a claim before the cut can only drop one of the players being kept (`keeping` in `rules.ts`); once the byes are known, a claim on a bye player can take a bench spot instead. At the cut the bench players join them. Everything clears at 11:59 PM Mountain two nights after the deadline, Thursday, Jan 14 (`openingWaivers` and `openingClear` in `second.ts`, `state.weekly.all`), counted from the deadline, not from the minute the cut runs. All those claims settle together; after that it's free agency until each team's Wild Card kickoff. Managers get a notification when the cut happens and another on the day the waivers clear (`waiverNotes`), and My Team shows a banner until then.
- Waiver claims (Second Season only): the highest bid on a player wins him, even when it isn't the bidder's first claim. That claim waits until the manager's higher-ranked claims settle, so his order decides which he gets if he runs short of FAAB or roster spots. Claims can add up to more FAAB than he has; each one only has to be within his balance (`topBidReady` in `engine.ts`).
- Notifications are `SS_NOTIFICATIONS` in [`src/lib/notify/config.ts`](src/lib/notify/config.ts): the start, the waivers after the cut (when they open and on the day they clear), once a round for eliminated players, trade offers, counters and rejections, waiver results, your players' touchdowns (with the score against that round's opponent and the same roasts as the league site), and @mentions or reactions to your moves in the SS chat.

## Yahoo replacement beta

The **Beta** button in the header opens `/beta.html`, a separate trial of a league platform that follows the league's own rules ([`rules/`](rules/README.md)): lineups, free agents, FAAB waivers with a rolling list, trades with commissioner review, matchups, standings and the Most Points race. It has its own data (one `BETA#STATE` item in the auth table, served by `/api/beta/*` in [`lambda/auth/beta.ts`](lambda/auth/beta.ts)) and never reads or writes Yahoo. The league site never reads it and still shows Yahoo's lineups.

- Rules live in [`src/lib/beta/engine.ts`](src/lib/beta/engine.ts); the pages are in [`src/components/beta/`](src/components/beta/).
- `npm run beta:seed` copies rosters, records and FAAB from the site's own Week data into `public/beta/seed.json`. The commissioner presses **Start the beta** on the Commissioner tab to load it.
- `npm run beta:players` builds `public/beta/players.json` (all NFL players) from ESPN, for the Players tab. Run it on your own computer.
- League Chat (League → League Chat, or the chat button in the header) lives in its own item, `BETA#CHAT` ([`lambda/auth/beta-chat.ts`](lambda/auth/beta-chat.ts)). It keeps the newest 500 messages; older ones move to their season's archive 100 at a time, and "Earlier messages" at the top of the chat loads them a season at a time. A sent message shows at once (faded, "Sending…") and goes to every open page over the WebSocket with the message itself in it, so nobody reloads the chat. Typing `@` offers managers' names; a mention, or a reaction to your move, lineup or trade, sends you a notification (`chatNotes` in [`lambda/auth/beta-chat.ts`](lambda/auth/beta-chat.ts)).
- Trades have a private thread for the teams in them: the offer's note, a comment sent with a counter, why it was turned down, and messages back and forth. Nobody else gets it from the server.
- The bell in the header is the inbox: trade offers waiting on you, answers to yours, trade messages, waiver results, and on the league site your SportsBook bets. Watch lists, what you've read and closed, and when you last opened the inbox are saved per manager on the server (`/api/prefs`), so they follow you between devices.
- My Team shows how each opponent ranks against the player's position this season, like Yahoo (`2nd` = gives up the 2nd-most points, a good matchup in green; `31st` = the 2nd-fewest, a tough one in red), from `data/season-points.json` ([`src/lib/players/vsPosition.ts`](src/lib/players/vsPosition.ts)).
- The player card's Highlights tab (beta only, not the league site or Second Season) lists the NFL's own YouTube clips of him. The every-minute check reads the NFL channel's newest uploads while games are on and matches each title to players ([`lambda/auth/highlights.ts`](lambda/auth/highlights.ts)); a clip it isn't sure about is left out. The NFL blocks its videos on other sites, so a clip opens YouTube. It needs a free YouTube Data API key in the `YOUTUBE_API_KEY` repository secret, and `youtube_api_key` in `infra/terraform.tfvars` if you apply by hand; the next push to `main` puts it in place.
- A manager who forgot their password: the commissioner makes a one-time reset link on the league site's Commissioner page and sends it to them. It lasts two days. Anyone can React (😂 😡 🔥 🤡 💀 👀 🗑️, plus a comment) to a trade, a pickup, drop or waiver win, a story in a player's news, or a player in another team's lineup on the matchup page. That posts a line like "Daniel laughed at Nicholas starting Justin Tucker" to the chat. The server writes that line from the league state ([`src/lib/beta/chat.ts`](src/lib/beta/chat.ts)).
- Scores use the same ESPN live points as the Matchups tab. Weeks close on their own about 8 hours after the last kickoff. The auth Lambda's every-minute check settles waivers, trades and weeks whether or not anyone has the beta open.
- Waivers settle at 11:59 PM Mountain. Everyone whose NFL team has kicked off is on waivers until Tuesday night, 11:59 PM Mountain (`state.weekly`, `weeklyClearTime`); a dropped player also gets at least 2 days. Claims are private until they settle.
- The commissioner can edit any roster, undo a single move, open keeper picks and start the next season (Commissioner tab).
- The beta's notifications (trade offers, counters and rejections, waiver results, a starter ruled Out) are built but switched off: set `BETA_NOTIFICATIONS` in [`src/lib/notify/config.ts`](src/lib/notify/config.ts) to `true` and push.
- The league site's alerts are on, for managers who turn notifications on in the account menu or from the pop-up that asks (`src/components/NotificationPrompt.tsx`; it comes back a week after "Not now"). When a week's recap goes live (`RECAP_WEEK` moves on), everyone hears how their game came out; tapping it opens the recap. Every manager hears about their players' touchdowns, and a League Chat @mention or reaction to their move, lineup or trade. The wording is in [`src/lib/notify/alerts.ts`](src/lib/notify/alerts.ts) and the roasts in [`src/lib/notify/roasts.ts`](src/lib/notify/roasts.ts); touchdown alerts have their own roasts, written for a game still going, harsher the further behind the target is (under 10 points, 10 to 30, 30 or more). There are at least fifteen for each manager, side and margin, plus a few for every matchup in [`src/lib/notify/rivalries.ts`](src/lib/notify/rivalries.ts) (Noah and Zachary, brothers, get extra), all taken in turn, so nobody sees the same one twice in a week until they have had at least 17 touchdown alerts.
- The SportsBook (League → SportsBook) is one-on-one side bets in FAAB: who wins a matchup, a spread, a team's score over or under a line, the week's top score, the title, the Toilet Bowl and season points ([`src/lib/bets/kinds.ts`](src/lib/bets/kinds.ts)). Every bet needs another manager to take the other side for the same FAAB, so FAAB only moves between the two of them; a bet right on its line is a push, and nobody pays. A new bet is posted to League Chat with a Take it button, open pages hear about every change (a `bets` note over the WebSocket), and the leaderboard ranks net FAAB won. Matched bets settle themselves after Tuesday's stat corrections (`settleFinished` in [`lambda/auth/league.ts`](lambda/auth/league.ts)); the commissioner moves the FAAB in Yahoo.
- Changes to `lambda/` deploy on their own with the next push to `main`.
- An EventBridge rule pings the auth Lambda every 5 minutes (`{"warm": true}`, [`infra/tick.tf`](infra/tick.tf)) so a request rarely waits for it to start up.

## Weekly updates

The scores roll over by themselves ([`src/lib/season/auto.ts`](src/lib/season/auto.ts), [`lambda/auth/league.ts`](lambda/auth/league.ts), `/api/league`). When a week's games are over, its final scores are worked out from ESPN's stats and kept; the brackets, the Most Points race and side bets follow. After Tuesday's stat corrections the Matchups tab moves to the next week with last week's lineups, until the new week's file has Yahoo's. Yahoo numbers entered by hand always win.

For the lineups and the write-ups, follow [`WEEKLY_UPDATE.md`](WEEKLY_UPDATE.md). It lists every file that changes: scores, standings and the Playoff Picture, trades, waivers, FAAB, news, the personal recaps, and the running jokes.

## Deployment

Pushing to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): tests and lint → build → sync `out/` to S3 → invalidate the CloudFront cache → build both Lambdas (`npm run build:lambda`) and update the code of any that changed. It can also be run by hand from the Actions tab. Authentication to AWS uses OIDC federation (GitHub issues a short-lived signed token, AWS trades it for temporary credentials scoped to a single least-privilege deploy role) — no AWS keys are stored in GitHub.

**Branch workflow:** all changes are committed to `dev` first. Nothing goes live until `dev` is merged into `main` and pushed.

```bash
git checkout dev
# make changes, commit
git checkout main
git merge dev
git push origin main dev
```
