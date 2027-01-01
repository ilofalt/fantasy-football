"use client";

import { Suspense, useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { DecoratedBracket, FinalsBanner, useFinalsOf } from "@/components/finals/finals";
import { winPct } from "@/lib/playoffs/seed";
import { standings, weekScore } from "@/lib/beta/engine";
import { weekName } from "@/lib/beta/rules";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { DenseTable, Note, Section, SectionTitle } from "./ui";
import { useTeamProjection } from "./LeaguePanel";
import { useOpenMatchup } from "./Matchups";
import { useBetaBrackets, type BetaBracketData } from "./useBrackets";

const PLAYOFF_RULES = [
  "The top 6 teams make the playoffs, Weeks 15–17. Seeds 1 and 2 have a bye in Week 15.",
  "The bracket reseeds: in Week 16 the 1 seed plays the lowest remaining seed. Ties go to the higher seed.",
  "The Round 1 losers play for 5th in Week 16, and the semifinal losers play for 3rd in Week 17.",
];
const TOILET_RULES = [
  "Seeds 7–12 play the Toilet Bowl in Weeks 15–17, and the loser moves on.",
  "Week 15: 7 plays 10 and 8 plays 9. Seeds 11 and 12 have a bye.",
  "Week 16: the two Week 15 losers play seeds 11 and 12. Week 17: the two Week 16 losers play, and the loser takes it.",
  "Teams that get out play for their final place: the Week 15 winners for 7th in Week 16, and the Week 16 winners for 9th in Week 17.",
];

const SECOND_RULES = [
  "The bracket was drawn at random. Everyone plays in the Wild Card round: 1 vs 12, 2 vs 11 and so on.",
  "Win and you move on. Lose and you're out, and your whole team goes to waivers for whoever is left.",
  "In the Wild Card round, the 2 losers with the most points go through too. The 8 left are seeded by that round, winners first, and the bracket is set from there. Neither loser plays the manager who just beat them: if one would, the two swap places.",
  "A tie goes to the better draw in the Wild Card round, and the better seed after it.",
];

function Rules({ rules }: { rules: string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {rules.map((r) => (
        <Typography component="li" key={r} variant="body2" color="textSecondary" sx={{ lineHeight: 1.7 }}>
          {r}
        </Typography>
      ))}
    </Box>
  );
}

/**
 * Opens the page at the Toilet Bowl for a manager who's in it. Everyone else (the playoff teams, visitors,
 * Second Season, which has no Toilet Bowl) starts at the top. Only as the page opens; after that it stays put.
 */
function useOpenAtToiletBowl(brackets: BetaBracketData | null) {
  const { me } = useBeta();
  const start = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  const mySeed = brackets?.seeded.find((t) => t.manager === me)?.seed;
  const first = brackets?.toiletbowl.rounds[0];
  const inIt =
    mySeed !== undefined &&
    !!first &&
    (!!first.byes?.includes(mySeed) || first.games.some((g) => g.slots.some((s) => "seed" in s && s.seed === mySeed)));
  useLayoutEffect(() => {
    if (placed.current || !inIt || !start.current) return;
    placed.current = true;
    // Just below the header, which stays on screen.
    const header = document.querySelector("[data-sticky-header]")?.getBoundingClientRect().height ?? 0;
    window.scrollTo({ top: start.current.getBoundingClientRect().top + window.scrollY - header - 8 });
  }, [inIt]);
  return start;
}

/** The three weeks as tabs, in a bracket's title bar: picking one makes that week's games stand out. */
function WeekTabs({ weeks, selected, onPick }: { weeks: number[]; selected: number; onPick: (week: number) => void }) {
  return (
    <Stack direction="row" role="group" aria-label="Highlight a week" spacing={0.5} sx={{ mr: -1 }}>
      {weeks.map((week) => {
        const on = week === selected;
        return (
          <ButtonBase
            key={week}
            aria-pressed={on}
            onClick={() => onPick(week)}
            sx={{
              minHeight: 32,
              px: 1.25,
              borderRadius: 4,
              fontFamily: (t) => t.typography.fontFamily,
              fontSize: "0.78rem",
              fontWeight: on ? 700 : 500,
              color: on ? "primary.contrastText" : "text.secondary",
              bgcolor: on ? "primary.main" : "transparent",
            }}
          >
            Week {week}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/** The league site's two brackets, filled in from the beta's own games and scores (src/lib/beta/brackets.ts). */
export function BetaBrackets({ state }: { state: BetaState }) {
  const brackets = useBetaBrackets();
  // A game opens the matchup window, for the week being played and earlier ones.
  const openMatchup = useOpenMatchup();
  const canOpen = (week: number) => week <= state.week;
  const toiletRef = useOpenAtToiletBowl(brackets);
  // The week picked in either title bar, for both brackets; the one being played until then.
  const [picked, setPicked] = useState<{ week: number; taps: number } | null>(null);
  // The Championship and the Toilet Bowl, once both teams in each are known (src/components/finals).
  const finals = useFinalsOf(brackets);
  if (!brackets) return null;
  const { seeded, live, playoffs, toiletbowl } = brackets;
  // The Matchup of the Week has its poster until its week is over.
  const motw = finals.motw?.week === state.week ? finals.motw : null;
  const banner = (finals.champ || finals.toilet || motw) && (
    <Suspense fallback={null}>
      <FinalsBanner
        champ={finals.champ}
        toilet={finals.toilet}
        motw={motw}
        live={live}
        onOpen={openMatchup}
        weekLabel={(week) => weekName(state, week)}
      />
    </Suspense>
  );
  if (state.ss)
    return (
      <Box>
        {banner}
        <SectionTitle title="Guillotine bracket" meta="Lose and your team goes to waivers" />
        <DecoratedBracket
          final={finals.champ}
          bracket={playoffs}
          seeded={seeded}
          live={live}
          onOpen={openMatchup}
          canOpen={canOpen}
          motw={finals.motw}
          label="Second Season bracket"
          weekLabel={(week) => weekName(state, week)}
          championLabel="Second Season champion"
        />
        <Box sx={{ mt: 1.5 }}>
          <Rules rules={SECOND_RULES} />
        </Box>
      </Box>
    );
  const weeks = playoffs.rounds.map((r) => r.week);
  const highlight = picked ?? {
    week: Math.min(weeks[weeks.length - 1], Math.max(weeks[0], state.week)),
    taps: 0,
  };
  const tabs = (
    <WeekTabs
      weeks={weeks}
      selected={highlight.week}
      onPick={(week) => setPicked({ week, taps: highlight.taps + 1 })}
    />
  );
  return (
    <Stack spacing={3}>
      {banner}
      <Box>
        <SectionTitle title="Playoffs" action={tabs} />
        <DecoratedBracket
          final={finals.champ}
          bracket={playoffs}
          seeded={seeded}
          live={live}
          onOpen={openMatchup}
          canOpen={canOpen}
          label="Playoff bracket"
          highlight={highlight}
        />
        <Box sx={{ mt: 1.5 }}>
          <Rules rules={PLAYOFF_RULES} />
        </Box>
      </Box>
      <Box ref={toiletRef}>
        <SectionTitle title="Toilet Bowl" action={tabs} />
        <DecoratedBracket
          final={finals.toilet}
          bracket={toiletbowl}
          seeded={seeded}
          live={live}
          onOpen={openMatchup}
          canOpen={canOpen}
          label="Toilet Bowl bracket"
          highlight={highlight}
        />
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
  const weeks = Object.keys(state.scores)
    .map(Number)
    .sort((a, b) => a - b);
  const stats = rows.map((r) => {
    const pts = weeks.map((w) => weekScore(state, w, r.manager)).filter((x): x is number => x !== null);
    const avg = pts.length
      ? pts.reduce((s, x) => s + x, 0) / pts.length
      : (projection(state.week, r.manager)?.total ?? 0);
    const last = pts.slice(-3);
    const recent = last.length ? last.reduce((s, x) => s + x, 0) / last.length : avg;
    return {
      manager: r.manager,
      rec: `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`,
      win: winPct({ ...r, wins: r.w, losses: r.l, ties: r.t, pointsFor: r.pf, pointsAgainst: 0, streak: "" }),
      avg,
      recent,
      pts: pts.length,
    };
  });
  const z = (key: "win" | "avg" | "recent") => {
    const v = stats.map((s) => s[key]);
    const mean = v.reduce((a, b) => a + b, 0) / (v.length || 1);
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (v.length || 1)) || 1;
    return (x: number) => (x - mean) / sd;
  };
  const zw = z("win"),
    za = z("avg"),
    zr = z("recent");
  const ranked = stats
    .map((s) => ({ ...s, power: 0.5 * zw(s.win) + 0.3 * za(s.avg) + 0.2 * zr(s.recent) }))
    .sort((a, b) => b.power - a.power);
  return (
    <Section
      title="Power rankings"
      meta={weeks.length ? "Avg pts from finished weeks" : "Scoring uses this week's projection"}
    >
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
      <Note>
        50% record, 30% scoring, 20% the last three weeks. Before any weeks are finished, scoring uses this week&apos;s
        projection.
      </Note>
    </Section>
  );
}
