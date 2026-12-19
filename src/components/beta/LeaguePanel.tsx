"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { standings, weekScore } from "@/lib/beta/engine";
import type { BetaState, LogEntry } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { LinkedText } from "./PlayerCard";
import { yahooActivity } from "@/lib/beta/yahoo";

const fmt = (n: number) => n.toFixed(2);
const when = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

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
    const adj = state.adjustments.filter((a) => a.week === week && a.manager === manager).reduce((s, a) => s + a.delta, 0);
    return { points: Math.round((starters.reduce((s, r) => s + (pointsOf(r) ?? 0), 0) + adj) * 100) / 100, final: false };
  };
}

/**
 * A team's projected week total: points from players whose games have started, projections for the
 * rest. `left` counts starters still to play, which is what keeps the win probability honest.
 */
export function useTeamProjection() {
  const { state, pointsOf, projOf } = useBeta();
  return (week: number, manager: string): { total: number; left: number } | null => {
    if (!state || week !== state.week || weekScore(state, week, manager) !== null) return null;
    const starters = state.teams[manager].roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
    if (!starters.some((r) => projOf(r) !== null)) return null;
    const adj = state.adjustments.filter((a) => a.week === week && a.manager === manager).reduce((s, a) => s + a.delta, 0);
    const total = starters.reduce((s, r) => s + (pointsOf(r) ?? projOf(r) ?? 0), 0) + adj;
    return { total, left: starters.filter((r) => pointsOf(r) === null).length };
  };
}

export function BetaStandings({ state }: { state: BetaState }) {
  const rows = standings(state);
  const byPoints = [...rows].sort((a, b) => b.pf - a.pf);
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h6" component="h2">
          Standings
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Records start from Yahoo&apos;s and add games played in the beta.
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Manager</TableCell>
              <TableCell align="right">W-L-T</TableCell>
              <TableCell align="right">FAAB</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.manager}>
                <TableCell>{i + 1}</TableCell>
                <TableCell>{r.manager}</TableCell>
                <TableCell align="right">
                  {r.w}-{r.l}
                  {r.t ? `-${r.t}` : ""}
                </TableCell>
                <TableCell align="right">${state.teams[r.manager].faab}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
      <Box>
        <Typography variant="h6" component="h2">
          Most Points race
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Total points from Week 1 through Week 17, byes included. These are the beta&apos;s own weeks, so they only
          cover weeks the commissioner has closed here.
        </Typography>
        <Table size="small">
          <TableBody>
            {byPoints.map((r, i) => (
              <TableRow key={r.manager}>
                <TableCell>{i + 1}</TableCell>
                <TableCell>{r.manager}</TableCell>
                <TableCell align="right">{fmt(r.pf)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  );
}

export function BetaActivity({ state }: { state: BetaState }) {
  return (
    <Stack spacing={3}>
      <TransactionList entries={state.log} empty="Nothing yet in the beta." />
      <Box>
        <Typography variant="h6" component="h2" sx={{ mb: 0.5 }}>
          Earlier this season (Yahoo)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Adds, drops and trades from before the beta started.
        </Typography>
        <TransactionList entries={yahooActivity().slice(0, 60)} dateOnly />
      </Box>
    </Stack>
  );
}

/** A list of league log lines, newest first, with player names clickable. */
const day = (t: number) => new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });

export function TransactionList({ entries, dateOnly, empty = "Nothing yet." }: { entries: LogEntry[]; dateOnly?: boolean; empty?: string }) {
  return (
    <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {entries.length === 0 && <Typography color="text.secondary">{empty}</Typography>}
      {entries.map((l, i) => (
        <Box component="li" key={`${l.at}-${i}`} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
          <Typography variant="body2">
            <LinkedText text={l.text} />
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {dateOnly ? day(l.at) : when(l.at)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function BetaRules() {
  const items = [
    ["Teams", "12 teams, head-to-head."],
    ["Roster", "QB, 2 RB, 2 WR, TE, W/R/T, K, DEF, 5 bench and 1 IR. 15 players total."],
    ["Scoring", "Not PPR. 1 point per 25 passing yards, 4 for a passing TD, 1 per 10 rushing or receiving yards, 6 per TD, 0.5 per rushing or receiving first down, −2 per fumble lost. Kickers get 1 per 10 yards on made field goals and −1 for any miss. The Yahoo double-charge on 50+ yard misses is not copied. Scores use the same ESPN-based live scoring as the Matchups tab."],
    ["Waivers", "FAAB with a continual rolling list as the tiebreak. 2-day waiver period for dropped players. No limit on adds."],
    ["Trades", "Players, picks and FAAB. The commissioner has a 2-day window to reject an accepted trade. Deadline Nov 28, 2026 unless the commissioner moves it."],
    ["Playoffs", "Top 6 make it, Weeks 15–17. Seeds 1–2 get byes; Round 1 is 3 vs 6 and 4 vs 5. The bottom 6 play the Toilet Bowl: 7 vs 10 and 8 vs 9, with seeds 11–12 on a bye."],
    ["Prize", "Most total points from Week 1 through Week 17, byes included, gets their dues back."],
  ];
  return (
    <Box component="dl" sx={{ m: 0 }}>
      {items.map(([k, v]) => (
        <Box key={k} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
          <Typography component="dt" sx={{ fontWeight: 700 }}>
            {k}
          </Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>
            {v}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
