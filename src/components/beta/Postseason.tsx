"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import BracketView, { type LiveScores } from "@/components/BracketView";
import { playoffBracket, toiletBowlBracket, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import { winPct, type SeededTeam } from "@/lib/playoffs/seed";
import { seedingOf, standings, weekScore } from "@/lib/beta/engine";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { DenseTable, Note, Section, SectionTitle } from "./ui";
import { useTeamProjection } from "./LeaguePanel";
import { useOpenMatchup } from "./Matchups";

// The same two brackets as the league site (src/content/postseason.ts), filled in from the beta's own
// games and scores. Seeds are set from the standings through Week 14 and don't move once the
// postseason starts.

function fill(template: PostseasonBracket, key: "playoffs" | "toiletbowl", state: BetaState, seeded: SeededTeam[]): PostseasonBracket {
  const seedOf = (m: string) => seeded.find((t) => t.manager === m)?.seed;
  const scoreOf = (week: number, a: string, b: string): [number, number] | undefined => {
    const sa = weekScore(state, week, a);
    const sb = weekScore(state, week, b);
    return sa === null || sb === null ? undefined : [sa, sb];
  };
  return {
    ...template,
    rounds: template.rounds.map((round) => {
      const played = (state.matchups[String(round.week)] ?? []).filter((g) => g[2] === key);
      const seeds = played.map(([a, b]) => [seedOf(a), seedOf(b)] as const);
      if (played.length === round.games.length && seeds.every(([x, y]) => x !== undefined && y !== undefined)) {
        const games: BracketGame[] = played
          .map(([a, b], i): BracketGame => {
            const [sa, sb] = seeds[i];
            const [first, second] = sa! <= sb! ? [a, b] : [b, a];
            return { slots: [{ seed: seedOf(first)! }, { seed: seedOf(second)! }], scores: scoreOf(round.week, first, second) };
          })
          .sort((x, y) => Math.min(...x.slots.map(slotSeed)) - Math.min(...y.slots.map(slotSeed)));
        return { ...round, games };
      }
      // Not set up yet: keep the placeholders, and show scores for any game that is already known.
      const games = round.games.map((g): BracketGame => {
        if (!("seed" in g.slots[0]) || !("seed" in g.slots[1])) return g;
        const [s0, s1] = [g.slots[0].seed, g.slots[1].seed];
        const a = seeded.find((t) => t.seed === s0)?.manager;
        const b = seeded.find((t) => t.seed === s1)?.manager;
        return a && b ? { ...g, scores: scoreOf(round.week, a, b) } : g;
      });
      return { ...round, games };
    }),
  };
}

const slotSeed = (s: Slot) => ("seed" in s ? s.seed : Infinity);

const PLAYOFF_RULES = [
  "The top 6 teams make the playoffs, Weeks 15–17. Seeds 1 and 2 have a bye in Week 15.",
  "The bracket reseeds: in Week 16 the 1 seed plays the lowest remaining seed. Ties go to the higher seed.",
];
const TOILET_RULES = [
  "Seeds 7–12 play the Toilet Bowl in Weeks 15–17, and the loser moves on.",
  "Week 15: 7 plays 10 and 8 plays 9. Seeds 11 and 12 have a bye.",
  "Week 16: the two Week 15 losers play seeds 11 and 12. Week 17: the two Week 16 losers play, and the loser takes it.",
];

function Rules({ rules }: { rules: string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {rules.map((r) => (
        <Typography component="li" key={r} variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
          {r}
        </Typography>
      ))}
    </Box>
  );
}

export function BetaBrackets({ state }: { state: BetaState }) {
  const seeded = seedingOf(state);
  const { pointsOf } = useBeta();
  const projection = useTeamProjection();
  // A game opens the matchup window, for the week being played and earlier ones.
  const openMatchup = useOpenMatchup();
  const canOpen = (week: number) => week <= state.week;
  // Points so far in the week being played, from each team's beta starters, until the week is scored.
  const live: LiveScores = { week: state.week, teams: {} };
  for (const [manager, team] of Object.entries(state.teams)) {
    const proj = projection(state.week, manager);
    if (!proj) continue;
    const adj = state.adjustments.filter((a) => a.week === state.week && a.manager === manager).reduce((x, a) => x + a.delta, 0);
    const starters = team.roster.filter((r) => r.slot !== "BN" && r.slot !== "IR");
    // Nobody has played yet: no score to show, just as the Matchups tab shows none.
    if (!starters.some((r) => pointsOf(r) !== null)) continue;
    const points = starters.reduce((x, r) => x + (pointsOf(r) ?? 0), 0) + adj;
    live.teams[manager] = { points: Math.round(points * 100) / 100, proj: proj.total, done: proj.gamesLeft === 0 };
  }
  return (
    <Stack spacing={3}>
      <Box>
        <SectionTitle title="Playoffs" meta="Top 6 · Weeks 15–17" />
        <BracketView bracket={fill(playoffBracket, "playoffs", state, seeded)} seeded={seeded} live={live} onOpen={openMatchup} canOpen={canOpen} label="Playoff bracket" />
        <Box sx={{ mt: 1.5 }}>
          <Rules rules={PLAYOFF_RULES} />
        </Box>
      </Box>
      <Box>
        <SectionTitle title="Toilet Bowl" meta="Bottom 6 · Weeks 15–17" />
        <BracketView bracket={fill(toiletBowlBracket, "toiletbowl", state, seeded)} seeded={seeded} live={live} onOpen={openMatchup} canOpen={canOpen} label="Toilet Bowl bracket" />
        <Box sx={{ mt: 1.5 }}>
          <Rules rules={TOILET_RULES} />
        </Box>
      </Box>
    </Stack>
  );
}

/**
 * Power rankings, worked out from the numbers: 50% record, 30% scoring (average points in finished
 * weeks, or this week's projection before any are in), 20% recent scoring (last 3 finished weeks).
 */
export function BetaPower({ state }: { state: BetaState }) {
  const { me } = useBeta();
  const projection = useTeamProjection();
  const rows = standings(state);
  const weeks = Object.keys(state.scores).map(Number).sort((a, b) => a - b);
  const stats = rows.map((r) => {
    const pts = weeks.map((w) => weekScore(state, w, r.manager)).filter((x): x is number => x !== null);
    const avg = pts.length ? pts.reduce((s, x) => s + x, 0) / pts.length : (projection(state.week, r.manager)?.total ?? 0);
    const last = pts.slice(-3);
    const recent = last.length ? last.reduce((s, x) => s + x, 0) / last.length : avg;
    return { manager: r.manager, rec: `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`, win: winPct({ ...r, wins: r.w, losses: r.l, ties: r.t, pointsFor: r.pf, pointsAgainst: 0, streak: "" }), avg, recent, pts: pts.length };
  });
  const z = (key: "win" | "avg" | "recent") => {
    const v = stats.map((s) => s[key]);
    const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1);
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length || 1)) || 1;
    return (x: number) => (x - mean) / sd;
  };
  const zw = z("win"), za = z("avg"), zr = z("recent");
  const ranked = stats
    .map((s) => ({ ...s, power: 0.5 * zw(s.win) + 0.3 * za(s.avg) + 0.2 * zr(s.recent) }))
    .sort((a, b) => b.power - a.power);
  return (
    <Section title="Power rankings" meta={weeks.length ? "Avg pts from finished weeks" : "Scoring uses this week's projection"}>
      <DenseTable>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 32 }}>#</TableCell>
            <TableCell>Team</TableCell>
            <TableCell>Record</TableCell>
            <TableCell align="right">{weeks.length ? "Avg pts" : "Proj"}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {ranked.map((r, i) => (
            <TableRow key={r.manager} selected={r.manager === me}>
              <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
              <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>{r.manager}</TableCell>
              <TableCell>{r.rec}</TableCell>
              <TableCell align="right">{r.avg ? r.avg.toFixed(2) : "–"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DenseTable>
      <Note>50% record, 30% scoring, 20% the last three weeks. Before any weeks are finished, scoring uses this week&apos;s projection.</Note>
    </Section>
  );
}
