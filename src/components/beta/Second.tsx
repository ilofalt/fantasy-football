"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { standings } from "@/lib/beta/engine";
import { BONUSES, eliminated, onBye, SS_SPOTS, weekName } from "@/lib/beta/rules";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { useTeamScore } from "./LeaguePanel";
import { bodyText, DenseTable, Note, Section } from "./ui";

// The few pieces only Second Season has. Everything else on its pages is the beta's.

const deadline = (ms: number) => new Date(ms).toLocaleString([], { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const names = (list: { name: string }[]) => list.map((p) => p.name).join(", ");

/** My Team: what needs doing now. */
export function SecondNotes() {
  const { me, state } = useBeta();
  const ss = state?.ss;
  const team = me ? state?.teams[me] : undefined;
  if (!state || !ss || !team) return null;
  const out = team.roster.filter((r) => eliminated(state, r));
  const byes = team.roster.filter((r) => r.slot !== "BN" && onBye(state, r));
  const leftover = team.roster.filter((r) => r.slot === "BN" && !onBye(state, r));
  return (
    <Stack spacing={1} sx={{ "&:empty": { display: "none" } }}>
      {!ss.cut && (
        <Alert severity="info">
          <strong>Pick the {SS_SPOTS} you&apos;re keeping.</strong> Whoever is in your starting spots at {deadline(ss.keepUntil)} stays, and your bench goes to
          waivers. Your superflex can hold anyone, quarterbacks included. Do nothing and your current starters stay.
        </Alert>
      )}
      {ss.cut && !ss.done && out.length > 0 && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" href="#players">
              Replace
            </Button>
          }
        >
          Out of the playoffs: {names(out)}. {out.length === 1 ? "He won't" : "They won't"} score again.
        </Alert>
      )}
      {ss.cut && byes.length > 0 && (
        <Alert severity="info">
          {names(byes)} {byes.length === 1 ? "is" : "are"} off this round. You can bench up to 2 players on a bye and add someone in their place. Bench spots close
          after the Wild Card round.
        </Alert>
      )}
      {ss.cut && leftover.length > 0 && (
        <Alert severity="warning">
          Byes are over and {names(leftover)} {leftover.length === 1 ? "doesn't" : "don't"} have an open spot. Drop someone before the {weekName(state, state.week)} round
          kicks off, or the app will. You can&apos;t add anyone until then.
        </Alert>
      )}
    </Stack>
  );
}

/** My Team: the FAAB still to earn for trying each part of the app. */
export function SecondBonuses() {
  const { me, state } = useBeta();
  const ss = state?.ss;
  if (!me || !ss || ss.done) return null;
  const left = BONUSES.filter((b) => !ss.earned[me]?.includes(b.id));
  if (!left.length) return null;
  return (
    <Section title="Earn FAAB" meta={`$${left.reduce((n, b) => n + b.faab, 0)} left`}>
      <Box component="ul" sx={{ listStyle: "none", m: 0, px: { xs: 1.5, sm: 2 }, py: 0.75, display: "grid", columnGap: 2, rowGap: 0.25, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
        {BONUSES.map((b) => {
          const done = !left.includes(b);
          return (
            <Stack component="li" key={b.id} direction="row" spacing={0.75} sx={{ alignItems: "center", opacity: done ? 0.55 : 1 }}>
              {done ? <CheckCircleIcon titleAccess="Done" color="success" sx={{ fontSize: 16 }} /> : <RadioButtonUncheckedIcon titleAccess="Not yet" sx={{ fontSize: 16, color: "text.secondary" }} />}
              <Typography
                {...(b.tab && !done ? { component: "a", href: `#${b.tab}` } : {})}
                sx={{ flex: 1, minWidth: 0, fontSize: bodyText, color: "inherit", textDecoration: b.tab && !done ? "underline" : "none", textUnderlineOffset: 3 }}
              >
                {b.label}
              </Typography>
              <Typography sx={{ fontSize: bodyText, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>${b.faab}</Typography>
            </Stack>
          );
        })}
      </Box>
    </Section>
  );
}

/** The leaderboard: total points win, and the round being played counts as it goes. */
export function SecondStandings({ state }: { state: BetaState }) {
  const { me } = useBeta();
  const score = useTeamScore();
  const rows = standings(state)
    .map((r) => {
      const now = score(state.week, r.manager);
      const alive = state.teams[r.manager].roster.filter((p) => !eliminated(state, p)).length;
      return { ...r, round: now.points, total: r.pf + (now.final ? 0 : (now.points ?? 0)), alive };
    })
    .sort((a, b) => b.total - a.total);
  return (
    <Section title="Standings" meta="Most total points wins">
      <DenseTable>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 32 }}>#</TableCell>
            <TableCell>Manager</TableCell>
            <TableCell align="right">Points</TableCell>
            <TableCell align="right">This round</TableCell>
            <TableCell align="right">Players left</TableCell>
            <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>
              W-L-T
            </TableCell>
            <TableCell align="right">FAAB</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={r.manager} selected={r.manager === me}>
              <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
              <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>
                {r.manager}
                {state.ss?.done && i === 0 && <Chip size="small" color="success" label="Champion" sx={{ ml: 0.75, height: 18, fontSize: "0.65rem" }} />}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                {r.total.toFixed(2)}
              </TableCell>
              <TableCell align="right">{r.round === null ? "–" : r.round.toFixed(2)}</TableCell>
              <TableCell align="right">{r.alive}</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>
                {r.w}-{r.l}
                {r.t ? `-${r.t}` : ""}
              </TableCell>
              <TableCell align="right">${state.teams[r.manager].faab}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DenseTable>
      <Note>Points from every round, Wild Card through the Super Bowl. Weekly matchups are for bragging rights only, and none of this goes in the league&apos;s history.</Note>
    </Section>
  );
}

export const SECOND_RULES: [string, string][] = [
  ["The game", "Only NFL playoff games count. The most total points from the Wild Card round through the Super Bowl wins, and nobody is eliminated. Each round also has a head-to-head matchup, just for bragging rights. None of it counts in the league's history, records or all-time series."],
  ["Your team", "You start with your final Yahoo roster and keep 7: whoever is in your starting spots at the deadline (your Week 17 starters unless you change them). Everyone else goes to waivers."],
  ["Roster", "A superflex, 2 RB, 2 WR, TE and FLEX. The superflex holds any position and is the only spot for a quarterback, so you can start one at most. No kickers, defenses or IR."],
  ["Bench", "Only for players on a bye, up to 2, so only in the Wild Card round. After it, benched players step in for anyone who was knocked out. If you still have more than 7, drop down before the next kickoff or the app drops your lowest scorers."],
  ["Scoring", "The league's own scoring, live from ESPN. Not PPR; first downs are worth 0.5. Projections are each player's season average, since nobody projects the playoffs in our scoring."],
  ["Waivers", "Everyone starts with $100 FAAB and can earn more on My Team by using the app. Waivers settle at 11:59 PM Mountain: a dropped player gets at least 2 days, and anyone whose team has played clears Wednesday night. Claims are private until they settle."],
  ["Trades", "Players and FAAB, no draft picks. A trade goes through as soon as it's accepted. The commissioner can undo one."],
];

/** Commissioner: starts a practice run or the real thing, or starts over. */
export function SecondStart() {
  const { state, run, busy } = useBeta();
  return (
    <Box sx={{ py: 2, borderBottom: 1, borderColor: "divider" }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        {state ? "Start over" : "Start Second Season"}
      </Typography>
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography variant="body2" color="text.secondary">
          Copies every team&apos;s roster from the league site&apos;s latest Yahoo lineups. Before January 5 it&apos;s a practice run. The real one starts by itself,
          replacing the practice run, once Week 17&apos;s file has Yahoo&apos;s final numbers.
          {state && " Starting over wipes every move made so far. The chat stays."}
        </Typography>
        <Button
          variant="contained"
          color={state ? "error" : "primary"}
          disabled={busy}
          onClick={() => {
            if (state && !window.confirm("Wipe Second Season and start over from Yahoo's rosters?")) return;
            run("init", { confirmReset: !!state });
          }}
        >
          {state ? "Wipe and start over" : "Start"}
        </Button>
      </Stack>
    </Box>
  );
}
