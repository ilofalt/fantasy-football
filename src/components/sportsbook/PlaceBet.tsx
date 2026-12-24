"use client";

import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { pointsRace } from "@/content/pointsRace";
import {
  BET_KINDS,
  FUTURES_WEEK,
  isFuture,
  lineText,
  onMatchup,
  overUnder,
  race,
  sidesOf,
  spreadText,
  validLine,
  MAX_SEASON,
  MAX_SPREAD,
  MAX_TOTAL,
} from "@/lib/bets/kinds";
import { placeBet, type BetsResponse, type NewBet } from "@/lib/bets/client";
import type { BetKind, BetSide } from "@/lib/bets/types";
import { liveProjection, matchupDone, remainingProjection, type WeekMatchups } from "@/lib/matchups/types";
import { teamsOf, withDecided, type Results } from "@/lib/season/auto";

// The SportsBook's form for a new bet: what kind, who it's about, the line and side where it has them, and
// how much. It only offers what the server takes (lambda/auth/league.ts betProblem): this week's matchups
// still being played, and for the title and the Toilet Bowl only teams still in them.

/** The half point just above a number: lines that can't land exactly on a score, so they rarely push. */
const half = (n: number) => Math.floor(n) + 0.5;

export default function PlaceBet({
  week,
  results,
  available,
  busy,
  act,
}: {
  /** The week bets are open on, with live points. */
  week: WeekMatchups;
  results: Results;
  available: number;
  busy: boolean;
  act: (run: () => Promise<BetsResponse>) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<BetKind>("winner");
  const [picked, setMatchupId] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [side, setSide] = useState<BetSide | null>(null);
  // Null until it's typed in: the projections' line stands.
  const [line, setLine] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [posted, setPosted] = useState(false);

  const openGames = week.status === "final" ? [] : week.matchups.filter((m) => !matchupDone(m));
  const matchupId = openGames.some((m) => m.id === picked) ? picked : (openGames[0]?.id ?? "");
  const matchup = openGames.find((m) => m.id === matchupId);
  const teams = matchup ? ([matchup.teams[0].manager, matchup.teams[1].manager] as [string, string]) : null;

  const totals = useMemo(() => pointsRace(week, results), [week, results]);
  const subjects = useMemo((): string[] => {
    if (kind === "top") return week.status === "final" ? [] : teamsOf(week).map((t) => t.manager);
    if (kind === "champion" || kind === "toilet") return [...race(kind, withDecided(results, week)).alive];
    if (kind === "season") return totals.rows.map((r) => r.manager);
    return [];
  }, [kind, week, results, totals]);
  const seasonOver = week.week >= FUTURES_WEEK && week.status === "final";

  // What the line would be from the projections, for the field's starting value and its hint.
  const team = (m: string) => teamsOf(week).find((t) => t.manager === m);
  const suggestion = ((): { line: number; hint: string } | null => {
    if (!pick) return null;
    if (kind === "spread" && teams) {
      const other = teams[0] === pick ? teams[1] : teams[0];
      const [a, b] = [team(pick), team(other)];
      if (!a || !b) return null;
      const gap = liveProjection(a) - liveProjection(b);
      const who = gap >= 0 ? pick : other;
      return { line: half(-gap), hint: `Projected: ${who} by ${lineText(Math.abs(Math.round(gap * 10) / 10))}` };
    }
    if (kind === "total") {
      const t = team(pick);
      return t ? { line: half(liveProjection(t)), hint: `Projected: ${lineText(liveProjection(t))}` } : null;
    }
    if (kind === "season") {
      const row = totals.rows.find((r) => r.manager === pick);
      if (!row) return null;
      // The rest of this week's projection, then the season's average for each week after it.
      const t = team(pick);
      const weeksIn = totals.finalThroughWeek + (totals.liveWeek ? 1 : 0);
      const avg = totals.finalThroughWeek ? (row.total - row.live) / totals.finalThroughWeek : 0;
      const thisWeek = week.status === "final" || !t ? 0 : totals.liveWeek ? remainingProjection(t) : liveProjection(t);
      const ahead = Math.max(0, FUTURES_WEEK - Math.max(week.week, weeksIn));
      const projected = row.total + thisWeek + ahead * avg;
      return {
        line: half(projected),
        hint: `${lineText(row.total)} so far; about ${lineText(Math.round(projected * 10) / 10)} projected`,
      };
    }
    return null;
  })();

  const lineValue = line ?? (suggestion ? String(suggestion.line) : "");
  const lineNumber = Number(lineValue);
  const lineOk =
    kind === "spread"
      ? lineValue !== "" && validLine(lineNumber, MAX_SPREAD) && lineNumber !== 0
      : kind === "total"
        ? lineValue !== "" && validLine(lineNumber, MAX_TOTAL) && lineNumber > 0
        : kind === "season"
          ? lineValue !== "" && validLine(lineNumber, MAX_SEASON) && lineNumber > 0
          : true;
  const needsSide = kind !== "winner" && kind !== "spread";
  const amountNumber = Number(amount);
  const amountValid = Number.isInteger(amountNumber) && amountNumber >= 1;

  const bet: Omit<NewBet, "amount"> | null = (() => {
    if (!pick || !lineOk || (needsSide && !side)) return null;
    if (onMatchup(kind)) {
      if (!teams || !matchup) return null;
      return {
        week: week.week,
        ...(kind === "winner" ? {} : { kind }),
        matchupId: matchup.id,
        teams,
        pick,
        ...(kind === "winner" ? {} : { line: lineNumber }),
        ...(kind === "total" && side ? { side } : {}),
      };
    }
    return {
      week: isFuture(kind) ? FUTURES_WEEK : week.week,
      kind,
      matchupId: "",
      teams: [pick, pick],
      pick,
      ...(overUnder(kind) ? { line: lineNumber } : {}),
      ...(side ? { side } : {}),
    };
  })();
  const sides = bet ? sidesOf(bet) : null;
  const canPlace = !!bet && amountValid && amountNumber <= available && !busy;

  const choose = (next: BetKind) => {
    setKind(next);
    setPick(null);
    setSide(null);
    setLine(null);
    setPosted(false);
  };
  const choosePick = (m: string | null) => {
    setPick(m);
    setLine(null);
    setPosted(false);
  };

  const unavailable =
    onMatchup(kind) && !openGames.length
      ? "Every matchup this week is over. Bets open again with next week's."
      : !onMatchup(kind) && !subjects.length
        ? kind === "top"
          ? "This week is over. Top-score bets open again with next week's."
          : "That's been decided, so it's closed for bets."
        : isFuture(kind) && seasonOver
          ? "The season is over."
          : null;
  const blurb = BET_KINDS.find((k) => k.kind === kind)?.blurb;

  return (
    <Stack spacing={2} sx={{ mt: 1 }}>
      <Box>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
          Kind of bet
        </Typography>
        <Stack
          direction="row"
          useFlexGap
          sx={{ flexWrap: "wrap", gap: 0.75 }}
          role="radiogroup"
          aria-label="Kind of bet"
        >
          {BET_KINDS.map((k) => (
            <Chip
              key={k.kind}
              label={k.label}
              role="radio"
              aria-checked={kind === k.kind}
              color={kind === k.kind ? "primary" : "default"}
              variant={kind === k.kind ? "filled" : "outlined"}
              onClick={() => choose(k.kind)}
            />
          ))}
        </Stack>
        {blurb && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {blurb}
          </Typography>
        )}
      </Box>

      {unavailable ? (
        <Typography color="text.secondary">{unavailable}</Typography>
      ) : (
        <>
          {onMatchup(kind) ? (
            <>
              <TextField
                select
                label={`Week ${week.week} matchup`}
                value={matchupId}
                onChange={(e) => {
                  setMatchupId(e.target.value);
                  choosePick(null);
                }}
                fullWidth
              >
                {openGames.map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    {m.teams[0].manager} vs. {m.teams[1].manager}
                  </MenuItem>
                ))}
              </TextField>
              {teams && (
                <ToggleButtonGroup
                  exclusive
                  fullWidth
                  color="primary"
                  value={pick}
                  onChange={(_, v: string | null) => choosePick(v)}
                  aria-label={kind === "winner" ? "Who wins" : kind === "spread" ? "Spread for" : "Team"}
                >
                  {teams.map((t) => (
                    <ToggleButton key={t} value={t}>
                      {kind === "winner" ? `${t} wins` : t}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              )}
            </>
          ) : (
            <TextField
              select
              label={kind === "top" ? `Week ${week.week} team` : "Team"}
              value={pick ?? ""}
              onChange={(e) => choosePick(e.target.value)}
              fullWidth
            >
              {subjects.map((m) => {
                const row = kind === "season" ? totals.rows.find((r) => r.manager === m) : undefined;
                return (
                  <MenuItem key={m} value={m}>
                    {row ? `${m} · ${lineText(row.total)}` : m}
                  </MenuItem>
                );
              })}
            </TextField>
          )}

          {pick && (kind === "spread" || overUnder(kind)) && (
            <TextField
              label={kind === "spread" ? `Spread for ${pick}` : "Line (points)"}
              type="number"
              value={lineValue}
              onChange={(e) => setLine(e.target.value)}
              slotProps={{ htmlInput: { step: 0.5 } }}
              helperText={
                kind === "spread"
                  ? `${suggestion ? `${suggestion.hint}. ` : ""}Negative gives points: ${spreadText(-6.5)} means ${pick} has to win by 7 or more.`
                  : suggestion?.hint
              }
              error={lineValue !== "" && !lineOk}
              fullWidth
            />
          )}

          {pick && needsSide && (
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              value={side}
              onChange={(_, v: BetSide | null) => setSide(v)}
              aria-label={overUnder(kind) ? "Over or under" : "Yes or no"}
            >
              {(overUnder(kind) ? (["over", "under"] as const) : (["yes", "no"] as const)).map((s) => (
                <ToggleButton key={s} value={s} sx={{ textTransform: "none" }}>
                  {sidesOf({ kind, teams: [pick, pick], pick, side: s, line: lineNumber }).bettor}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}

          <TextField
            label="FAAB to bet"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            slotProps={{ htmlInput: { min: 1, max: available, step: 1 } }}
            helperText={
              available <= 0
                ? "You have no FAAB available to bet."
                : amountValid && amountNumber > available
                  ? `You only have ${available} available.`
                  : `Up to ${available} available.`
            }
            error={amountValid && amountNumber > available}
            fullWidth
          />

          {sides && amountValid && (
            <Typography variant="body2" color="text.secondary">
              You&rsquo;re betting {amountNumber} FAAB that <strong>{sides.bettor}</strong>. Whoever takes it puts up
              the same {amountNumber} that <strong>{sides.taker}</strong>.
            </Typography>
          )}

          <Box>
            <Button
              variant="contained"
              disabled={!canPlace}
              onClick={async () => {
                if (!bet) return;
                if (await act(() => placeBet({ ...bet, amount: amountNumber }))) {
                  choosePick(null);
                  setSide(null);
                  setAmount("");
                  setPosted(true);
                }
              }}
            >
              {amountValid && sides ? `Bet ${amountNumber} FAAB` : "Place bet"}
            </Button>
          </Box>
        </>
      )}
      {posted && (
        <Alert severity="success" onClose={() => setPosted(false)}>
          Your bet is up, here and in League Chat, where anyone can take it.
        </Alert>
      )}
    </Stack>
  );
}
