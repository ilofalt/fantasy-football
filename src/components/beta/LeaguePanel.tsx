"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { standings, weekScore } from "@/lib/beta/engine";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";

type View = "matchups" | "standings" | "activity" | "rules";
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

function Matchups({ state }: { state: BetaState }) {
  const weeks = [...new Set([...Object.keys(state.matchups).map(Number), state.week])].sort((a, b) => a - b);
  const [week, setWeek] = useState(state.week);
  const score = useTeamScore();
  const games = state.matchups[String(week)] ?? [];
  const playing = new Set(games.flatMap(([a, b]) => [a, b]));
  const byes = Object.keys(state.teams).filter((m) => !playing.has(m));
  const cell = (m: string) => {
    const s = score(week, m);
    return s.points === null ? "–" : fmt(s.points);
  };
  return (
    <Stack spacing={2}>
      <TextField select size="small" label="Week" value={week} onChange={(e) => setWeek(Number(e.target.value))} sx={{ width: 140 }}>
        {weeks.map((w) => (
          <MenuItem key={w} value={w}>
            Week {w}
          </MenuItem>
        ))}
      </TextField>
      {games.length === 0 && <Typography color="text.secondary">No games set up for Week {week} yet.</Typography>}
      {games.map(([a, b, bracket]) => (
        <Box key={`${a}-${b}`} sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 1 }}>
          {bracket && <Chip size="small" sx={{ mb: 1 }} label={bracket === "playoffs" ? "Playoffs" : "Toilet Bowl"} />}
          {[a, b].map((m) => (
            <Stack key={m} direction="row" sx={{ justifyContent: "space-between", py: 0.25 }}>
              <Typography sx={{ fontWeight: 600 }}>{m}</Typography>
              <Typography sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{cell(m)}</Typography>
            </Stack>
          ))}
        </Box>
      ))}
      {games.length > 0 && byes.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          On a bye (their points still count toward the Most Points prize): {byes.join(", ")}
        </Typography>
      )}
    </Stack>
  );
}

function Standings({ state }: { state: BetaState }) {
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

function Activity({ state }: { state: BetaState }) {
  return (
    <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {state.log.length === 0 && <Typography color="text.secondary">Nothing yet.</Typography>}
      {state.log.map((l, i) => (
        <Box component="li" key={`${l.at}-${i}`} sx={{ py: 1, borderBottom: 1, borderColor: "divider" }}>
          <Typography variant="body2">{l.text}</Typography>
          <Typography variant="caption" color="text.secondary">
            {when(l.at)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function Rules() {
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

export default function LeaguePanel() {
  const { state } = useBeta();
  const [view, setView] = useState<View>("matchups");
  if (!state) return null;
  return (
    <Stack spacing={2}>
      <ToggleButtonGroup exclusive size="small" value={view} onChange={(_, v: View | null) => v && setView(v)} sx={{ flexWrap: "wrap" }}>
        <ToggleButton value="matchups">Matchups</ToggleButton>
        <ToggleButton value="standings">Standings</ToggleButton>
        <ToggleButton value="activity">Activity</ToggleButton>
        <ToggleButton value="rules">Rules</ToggleButton>
      </ToggleButtonGroup>
      {view === "matchups" && <Matchups state={state} />}
      {view === "standings" && <Standings state={state} />}
      {view === "activity" && <Activity state={state} />}
      {view === "rules" && <Rules />}
    </Stack>
  );
}
