"use client";

import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import EditNoteIcon from "@mui/icons-material/EditNote";
import RemoveIcon from "@mui/icons-material/Remove";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { standings, weekScore } from "@/lib/beta/engine";
import { teamPaceOf, type Pace } from "@/lib/live/play";
import type { BetaState, LogEntry } from "@/lib/beta/types";
import Permalink from "../Permalink";
import { useBeta } from "./BetaContext";
import { LinkedText } from "./PlayerCard";
import { ReactButton } from "./Chat";
import { moveTarget } from "@/lib/beta/chat";
import { yahooActivity } from "@/lib/beta/yahoo";
import { bodyText, DenseTable, Empty, Note, Section } from "./ui";
import { SECOND_RULES, SecondStandings } from "./Second";
import { NEAR_PROJECTION } from "./LivePlay";

const fmt = (n: number) => n.toFixed(2);
const when = (t: number) =>
  new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** A team's score for a week: final if the commissioner closed it, live from ESPN for the current week. */
export function useTeamScore() {
  const { state, pointsOf } = useBeta();
  return (week: number, manager: string): { points: number | null; final: boolean } => {
    if (!state) return { points: null, final: false };
    const done = weekScore(state, week, manager);
    if (done !== null) return { points: done, final: true };
    if (week !== state.week) return { points: null, final: false };
    const team = state.teams[manager];
    const starters = team.roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
    if (!starters.some((r) => pointsOf(r) !== null)) return { points: null, final: false };
    const adj = state.adjustments
      .filter((a) => a.week === week && a.manager === manager)
      .reduce((s, a) => s + a.delta, 0);
    return {
      points: Math.round((starters.reduce((s, r) => s + (pointsOf(r) ?? 0), 0) + adj) * 100) / 100,
      final: false,
    };
  };
}

/**
 * A team's projected week total: points so far plus projections for what's still to play. `left`
 * counts starters yet to play; `gamesLeft` adds up the share of each starter's game still to come
 * (a starter at halftime counts half), which is what keeps the win probability honest.
 */
export function useTeamProjection() {
  const { state, pointsOf, projOf, leftOf, liveProjOf, gameOf } = useBeta();
  // A team up to 15% under its projection stays white, not red, like a player's points.
  const close = NEAR_PROJECTION;
  return (
    week: number,
    manager: string,
  ): { total: number; before: number; pace: Pace | null; left: number; gamesLeft: number } | null => {
    if (!state || week !== state.week || weekScore(state, week, manager) !== null) return null;
    const starters = state.teams[manager].roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
    if (!starters.some((r) => projOf(r) !== null)) return null;
    const adj = state.adjustments
      .filter((a) => a.week === week && a.manager === manager)
      .reduce((s, a) => s + a.delta, 0);
    // Like Yahoo and Sleeper: points so far plus the projection for the part of his game still to
    // play, so a starter with 0 a minute in is still projected nearly his full total.
    const noGame = (team: string) => gameOf(team) === "bye" || gameOf(team) === "out";
    const total = starters.reduce((s, r) => s + (liveProjOf(r) ?? pointsOf(r) ?? 0), 0) + adj;
    // Before kickoff: each starter's own projection. One without a projection counts as whatever he scores,
    // so he doesn't push the team over or under.
    const before = starters.reduce((s, r) => s + (projOf(r) ?? pointsOf(r) ?? 0), 0) + adj;
    return {
      total,
      before,
      pace: teamPaceOf(total, before, close),
      left: starters.filter((r) => pointsOf(r) === null && !noGame(r.team)).length,
      gamesLeft: starters.reduce((s, r) => s + leftOf(r), 0),
    };
  };
}

export function BetaStandings({ state }: { state: BetaState }) {
  const { me, league, second } = useBeta();
  const score = useTeamScore();
  const rows = standings(state);
  // The week in progress counts as it goes, like the league site's race.
  const now = Object.fromEntries(
    rows.map((r) => [r.manager, state.week <= 17 ? score(state.week, r.manager) : { points: null, final: true }]),
  );
  const liveWeek = Object.values(now).some((x) => !x.final && x.points !== null);
  const total = (r: (typeof rows)[number]) => r.pf + (now[r.manager].final ? 0 : (now[r.manager].points ?? 0));
  const byPoints = [...rows].sort((a, b) => total(b) - total(a));
  if (second) return <SecondStandings state={state} />;
  return (
    <Box
      sx={{
        display: "grid",
        gap: 1.5,
        gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" },
        alignItems: "start",
      }}
    >
      {/* The share pages open the league site, so the beta's links are to its own page. */}
      <Section
        id="standings"
        title="Standings"
        meta={state.week > 1 ? `PF through Week ${Math.min(state.week - 1, 17)}` : undefined}
        action={<Permalink tab="standings" anchor="standings" label="the standings" share={!!league} />}
      >
        <DenseTable>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 32 }}>#</TableCell>
              <TableCell>Manager</TableCell>
              <TableCell align="right">W-L-T</TableCell>
              {/* Every finished week through Week 17, byes included: the money-back points. */}
              <TableCell align="right">
                <abbr title="Points For" style={{ textDecoration: "none" }}>
                  PF
                </abbr>
              </TableCell>
              <TableCell align="right">FAAB</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow
                key={r.manager}
                selected={r.manager === me}
                sx={i === 5 ? { "& td": { borderBottom: 2, borderBottomColor: "text.secondary" } } : undefined}
              >
                <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
                <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>{r.manager}</TableCell>
                <TableCell align="right">
                  {r.w}-{r.l}
                  {r.t ? `-${r.t}` : ""}
                </TableCell>
                <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>
                  {fmt(r.pf)}
                </TableCell>
                <TableCell align="right">${state.teams[r.manager].faab}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DenseTable>
        <Note>
          The top 6 make the playoffs (the line under 6th); the bottom 6 play the Toilet Bowl. Points For (PF) counts
          every finished week through Week 17, byes included. Records and seeds are from Weeks 1–14, and points from
          those weeks break ties.
        </Note>
      </Section>
      <Section
        id="points-race"
        title="Most Points race"
        meta="Weeks 1–17"
        action={<Permalink tab="standings" anchor="points-race" label="the Most Points race" share={!!league} />}
      >
        <DenseTable>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 32 }}>#</TableCell>
              <TableCell>Manager</TableCell>
              <TableCell align="right">Points</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {byPoints.map((r, i) => (
              <TableRow key={r.manager} selected={r.manager === me}>
                <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
                <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>{r.manager}</TableCell>
                <TableCell align="right">{fmt(total(r))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DenseTable>
        <Note>
          Every week counts, byes and Weeks 1–14 from Yahoo included{liveWeek ? `, plus Week ${state.week} so far` : ""}
          . The winner gets their dues back.
        </Note>
      </Section>
    </Box>
  );
}

export function BetaActivity({ state }: { state: BetaState }) {
  const { league, second } = useBeta();
  if (league)
    return (
      <Section title="This season" meta="From Yahoo">
        <TransactionList entries={yahooActivity(state.season)} dateOnly />
        <Note>
          Every trade and the notable pickups and drops, added in the weekly update. The full list is on Yahoo.
        </Note>
      </Section>
    );
  return (
    <Stack spacing={1.5}>
      <Section title={second ? "In Second Season" : "In the beta"} meta={`${state.log.length} moves`}>
        <TransactionList entries={state.log} empty={second ? "Nothing yet." : "Nothing yet in the beta."} reactable />
      </Section>
      {!second && (
        <Section title="Earlier this season (Yahoo)" meta="Before the beta started">
          <TransactionList entries={yahooActivity().slice(0, 60)} dateOnly />
        </Section>
      )}
    </Stack>
  );
}

const MOVES: Partial<Record<LogEntry["kind"], { icon: typeof AddIcon; color: string }>> = {
  add: { icon: AddIcon, color: "success.main" },
  waiver: { icon: AttachMoneyIcon, color: "success.main" },
  drop: { icon: RemoveIcon, color: "error.main" },
  trade: { icon: SwapHorizIcon, color: "primary.main" },
};

/** What kind of move a line is, at a glance: a green plus, a red minus, a trade's arrows, a claim's dollar sign. */
function MoveIcon({ kind }: { kind: LogEntry["kind"] }) {
  const { icon: Icon, color } = MOVES[kind] ?? { icon: EditNoteIcon, color: "text.secondary" };
  return (
    <Box
      aria-hidden
      sx={{
        flexShrink: 0,
        width: 24,
        height: 24,
        borderRadius: "50%",
        display: "grid",
        placeItems: "center",
        border: 1,
        borderColor: color,
        color,
      }}
    >
      <Icon sx={{ fontSize: 16 }} />
    </Box>
  );
}

const TRADE = /^(\S+) traded with (\S+): (\1 got .+), (\2 got .+)\.$/;

/** A move's line. A trade's two sides each get their own, so it's clear who got whom. */
export function MoveText({ text }: { text: string }) {
  const trade = TRADE.exec(text);
  if (!trade) return <LinkedText text={text} />;
  return (
    <>
      {trade.slice(3).map((side) => (
        <div key={side}>
          <LinkedText text={side} />
        </div>
      ))}
    </>
  );
}

/** A list of league log lines, newest first, with player names clickable. */
const day = (t: number) => new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });

export function TransactionList({
  entries,
  dateOnly,
  empty = "Nothing yet.",
  reactable,
}: {
  entries: LogEntry[];
  dateOnly?: boolean;
  empty?: string;
  reactable?: boolean;
}) {
  const { state } = useBeta();
  if (!entries.length) return <Empty>{empty}</Empty>;
  return (
    <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {entries.map((l, i) => (
        <Box
          component="li"
          key={`${l.at}-${i}`}
          sx={{
            px: { xs: 1.5, sm: 2 },
            py: { xs: 0.625, sm: 1 },
            borderBottom: 1,
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            gap: 1.25,
          }}
        >
          <MoveIcon kind={l.kind} />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="body2"
              component="div"
              // Player names stand out, so the list can be skimmed.
              sx={{ fontSize: bodyText, lineHeight: 1.35, "& button": { fontWeight: 700 } }}
            >
              <MoveText text={l.text} />
              {l.undone && " (undone)"}
            </Typography>
            {/* A waiver win: everyone who bid on him, and why a bid that failed did. */}
            {l.bids && l.bids.length > 1 && (
              <Typography
                variant="caption"
                component="div"
                color="textSecondary"
                sx={{ lineHeight: 1.4, mt: 0.25, overflowWrap: "anywhere" }}
              >
                Bids:{" "}
                {l.bids.map((b, n) => (
                  <Box component="span" key={n} sx={n === 0 ? { color: "success.main", fontWeight: 700 } : undefined}>
                    {n > 0 && " · "}
                    {b.manager} ${b.bid}
                    {n === 0 ? " (won)" : b.why ? ` (failed: ${b.why})` : ""}
                  </Box>
                ))}
              </Typography>
            )}
            {/* The date sits tight under the line, small, so a phone shows more moves at once. */}
            <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.4 }}>
              {dateOnly ? day(l.at) : when(l.at)}
            </Typography>
          </Box>
          {/* Trades, pickups, drops and waiver wins can be reacted to; it posts to the league chat. */}
          {reactable &&
            state &&
            (() => {
              const target = moveTarget(state, l);
              return target ? <ReactButton target={target} compact /> : null;
            })()}
        </Box>
      ))}
    </Box>
  );
}

export function BetaRules() {
  const { league, second } = useBeta();
  const beta = [
    ["Teams", "12 teams, head-to-head."],
    [
      "Roster",
      "QB, 2 RB, 2 WR, TE, W/R/T, K, DEF and 5 bench: 14 active players, plus 1 on IR. A healthy player on IR blocks adds and claims until he's moved or dropped.",
    ],
    [
      "Scoring",
      "Not PPR. 1 point per 25 passing yards, 4 for a passing TD, 1 per 10 rushing or receiving yards, 6 per TD, 0.5 per rushing or receiving first down, −2 per fumble lost. Kickers get 1 per 10 yards on made field goals and −1 for any miss. Scores use the same ESPN-based live scoring as the Matchups tab.",
    ],
    [
      "Waivers",
      "FAAB with a continual rolling list as the tiebreak. The highest bid on each player wins him, even if it isn't your first claim; your own claims settle in the order you rank them, so one that wins can leave the next without the FAAB or the spot. The list only moves when it breaks a tie: the winner of a tie goes to the back. Waivers settle at 11:59 PM Mountain. Once a player's team kicks off, he's on waivers until Tuesday night. A dropped player gets at least 2 days: dropped by Sunday after playing, he clears Tuesday night; dropped Monday, Wednesday night. Claims are private until they settle. No limit on adds.",
    ],
    [
      "Trades",
      "Players, picks and FAAB. The commissioner has a 2-day window to reject an accepted trade. The trade deadline is the Saturday after Thanksgiving at 11:59 PM Mountain, like Yahoo's. If a team runs out of room before a trade goes through, it has a day to drop someone.",
    ],
    [
      "Playoffs",
      "Top 6 make it, Weeks 15–17. Seeds 1–2 get byes; Round 1 is 3 vs 6 and 4 vs 5. The bottom 6 play the Toilet Bowl: 7 vs 10 and 8 vs 9, with seeds 11–12 on a bye.",
    ],
    ["Prize", "Most total points from Week 1 through Week 17, byes included, gets their dues back."],
  ];
  // Where the real league differs from the beta (rules/README.md).
  const yahoo: Record<string, string> = {
    Roster: "QB, 2 RB, 2 WR, TE, W/R/T, K, DEF, 5 bench and 1 IR.",
    Scoring: `${beta.find(([k]) => k === "Scoring")![1].split(" Scores use")[0]} Live points come from ESPN's stats; Yahoo's numbers are final.`,
    Waivers:
      "FAAB with a continual rolling list as the tiebreak. 2-day waiver period, and weekly waivers run from game time to Tuesday. No limit on adds. All on Yahoo.",
    Trades:
      "Made on Yahoo. Draft picks can be traded. The commissioner has a 2-day window to reject a trade. The deadline was Nov 28.",
  };
  const items = second ? SECOND_RULES : league ? beta.map(([k, v]) => [k, yahoo[k] ?? v]) : beta;
  return (
    <Section title={second ? "Second Season" : "League settings"}>
      <Box component="dl" sx={{ m: 0 }}>
        {items.map(([k, v]) => (
          <Box
            key={k}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "120px 1fr" },
              columnGap: 2,
              px: { xs: 1.5, sm: 2 },
              py: { xs: 0.75, sm: 1 },
              borderBottom: 1,
              borderColor: "divider",
              "&:last-of-type": { borderBottom: 0 },
            }}
          >
            <Typography component="dt" sx={{ fontWeight: 700, fontSize: bodyText }}>
              {k}
            </Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: bodyText }}>
              {v}
            </Typography>
          </Box>
        ))}
      </Box>
    </Section>
  );
}
