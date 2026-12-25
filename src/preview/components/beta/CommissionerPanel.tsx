"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { loadSeed } from "@/lib/beta/client";
import type { BetaSeed, Game } from "@/lib/beta/types";
import UsageReport from "@/preview/components/UsageReport";
import { knockedOut } from "@/lib/beta/rules";
import { useBeta } from "./BetaContext";
import { SecondStart } from "./Second";
import { NextSeason, RosterEditor, UndoMoves } from "./CommissionerTools";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box sx={{ py: 2, borderBottom: 1, borderColor: "divider" }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        {children}
      </Stack>
    </Box>
  );
}

/** Puts every roster back to Yahoo's, keeping records, scores, schedule and FAAB. */
function ResetRosters() {
  const { run, busy } = useBeta();
  const [seed, setSeed] = useState<BetaSeed | null | undefined>(undefined);
  useEffect(() => {
    loadSeed().then(setSeed);
  }, []);
  return (
    <Section title="Reset rosters to Yahoo">
      <Typography variant="body2" color="textSecondary">
        Puts every team&apos;s roster and FAAB back to what Yahoo has, from the league site&apos;s copy (Week{" "}
        {seed?.week ?? "?"}). Records, scores and the schedule stay. Players on waivers, waiver claims, trade blocks and
        open trades are cleared.
      </Typography>
      {seed === null && (
        <Typography color="error">public/beta/seed.json is missing. Run npm run beta:seed and deploy.</Typography>
      )}
      <Button
        variant="contained"
        color="warning"
        disabled={busy || !seed}
        onClick={() => {
          if (
            !window.confirm(
              "Reset every roster and FAAB balance to Yahoo's? Adds, drops, trades and FAAB spent in the beta are undone.",
            )
          )
            return;
          run("reset-rosters", { seed });
        }}
      >
        Reset rosters to Yahoo
      </Button>
    </Section>
  );
}

function Start() {
  const { state, run, busy } = useBeta();
  const [seed, setSeed] = useState<BetaSeed | null | undefined>(undefined);
  useEffect(() => {
    loadSeed().then(setSeed);
  }, []);
  return (
    <Section title={state ? "Restart the beta" : "Start the beta"}>
      <Typography variant="body2" color="textSecondary">
        Copies each team&apos;s roster, record and FAAB from the league site&apos;s own data (Week {seed?.week ?? "?"}).
        Yahoo isn&apos;t touched.
        {state && " Restarting wipes everything done in the beta so far."}
      </Typography>
      {seed === null && (
        <Typography color="error">public/beta/seed.json is missing. Run npm run beta:seed and deploy.</Typography>
      )}
      <Button
        variant="contained"
        color={state ? "error" : "primary"}
        disabled={busy || !seed}
        onClick={() => {
          if (state && !window.confirm("Wipe the beta and start over from the seed?")) return;
          run("init", { seed, confirmReset: !!state });
        }}
      >
        {state ? "Wipe and restart" : "Start the beta"}
      </Button>
    </Section>
  );
}

export default function CommissionerPanel() {
  const { state, run, busy, pointsOf, second } = useBeta();
  const managers = state ? Object.keys(state.teams) : [];
  /** Second Season's losers don't score any more. */
  const playing = state ? managers.filter((m) => !knockedOut(state, m)) : [];

  const [review, setReview] = useState("48");
  const [week, setWeek] = useState("");
  const [fWeek, setFWeek] = useState("");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [aMgr, setAMgr] = useState("");
  const [aWeek, setAWeek] = useState("");
  const [aDelta, setADelta] = useState("1");
  const [aNote, setANote] = useState("");
  const [fMgr, setFMgr] = useState("");
  const [fAmt, setFAmt] = useState("");
  const [gWeek, setGWeek] = useState("");
  const [games, setGames] = useState<Game[]>([]);

  // Refill the settings forms whenever the league state changes (adjusting state while rendering,
  // rather than in an effect, so React doesn't render twice).
  const [syncedState, setSyncedState] = useState<typeof state>(null);
  if (state && state !== syncedState) {
    setSyncedState(state);
    setReview(String(state.settings.tradeReviewHours));
    setWeek(String(state.week));
    if (!fWeek) setFWeek(String(state.week));
    if (!aWeek) setAWeek(String(state.week));
    if (!gWeek) setGWeek(String(state.week + 1));
  }

  // Fill the finalize form from this week's live points.
  const [scoresFor, setScoresFor] = useState<{ week?: number; fWeek: string; pointsOf: typeof pointsOf } | null>(null);
  if (!scoresFor || scoresFor.week !== state?.week || scoresFor.fWeek !== fWeek || scoresFor.pointsOf !== pointsOf) {
    setScoresFor({ week: state?.week, fWeek, pointsOf });
    if (state && Number(fWeek) === state.week)
      setScores(
        Object.fromEntries(
          managers.map((m) => [
            m,
            String(
              Math.round(
                state.teams[m].roster
                  .filter((r) => r.slot !== "BN" && r.slot !== "IR")
                  .reduce((s, r) => s + (pointsOf(r) ?? 0), 0) * 100,
              ) / 100,
            ),
          ]),
        ),
      );
  }

  if (!state) return second ? <SecondStart /> : <Start />;

  // The kind of game is its bracket, or for a placement game the bracket and place ("playoffs-3").
  const setGame = (i: number, idx: 0 | 1 | 2, v: string) =>
    setGames((g) =>
      g.map((x, j) => {
        if (j !== i) return x;
        if (idx < 2) return x.map((y, k) => (k === idx ? v : y)) as Game;
        const [bracket, place] = v.split("-");
        return (
          bracket ? (place ? [x[0], x[1], bracket, Number(place)] : [x[0], x[1], bracket]) : [x[0], x[1]]
        ) as Game;
      }),
    );

  return (
    <Box>
      <Section title="Who uses the sites">
        <UsageReport second={second} />
      </Section>

      <Section title="Edit a roster">
        <RosterEditor />
      </Section>

      <Section title="Undo a move">
        <UndoMoves />
      </Section>

      <Section title="Waivers">
        <Typography variant="body2" color="textSecondary">
          Waivers settle on their own at 11:59 PM Mountain, with nobody online. This settles every claim right now
          instead, whatever day its player clears.
        </Typography>
        <Button
          variant="outlined"
          disabled={busy}
          onClick={() => run("process-waivers")}
          sx={{ alignSelf: "flex-start" }}
        >
          Process waivers now
        </Button>
      </Section>

      <Section title="Settings">
        <FormControlLabel
          control={
            <Switch
              checked={state.settings.lineupsLocked}
              onChange={(e) => run("settings", { lineupsLocked: e.target.checked })}
            />
          }
          label="Lock lineups (turn on when games start)"
        />
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
          <TextField
            size="small"
            label="Current week"
            type="number"
            value={week}
            onChange={(e) => setWeek(e.target.value)}
            sx={{ width: 130 }}
          />
          <TextField
            size="small"
            label="Trade review (hours)"
            type="number"
            value={review}
            onChange={(e) => setReview(e.target.value)}
            sx={{ width: 170 }}
          />
        </Stack>
        <Button
          variant="outlined"
          disabled={busy}
          onClick={() =>
            run("settings", {
              week: Number(week),
              tradeReviewHours: Number(review),
            })
          }
        >
          Save settings
        </Button>
      </Section>

      {!second && (
        <Section title="Set a week's games">
          <Typography variant="body2" color="textSecondary">
            For the playoff and Toilet Bowl rounds. Teams not listed are on a bye.
          </Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <TextField
              size="small"
              label="Week"
              type="number"
              value={gWeek}
              onChange={(e) => setGWeek(e.target.value)}
              sx={{ width: 100 }}
            />
            <Button
              size="small"
              onClick={() => setGames(state.matchups[gWeek] ? state.matchups[gWeek].map((g) => [...g] as Game) : [])}
            >
              Load current
            </Button>
            <Button size="small" onClick={() => setGames((g) => [...g, ["", ""]])} disabled={games.length >= 6}>
              Add game
            </Button>
          </Stack>
          {games.map((g, i) => (
            <Stack key={i} direction="row" spacing={1}>
              {([0, 1] as const).map((idx) => (
                <TextField
                  key={idx}
                  select
                  size="small"
                  value={g[idx]}
                  onChange={(e) => setGame(i, idx, e.target.value)}
                  sx={{ width: 130 }}
                >
                  {managers.map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </TextField>
              ))}
              <TextField
                select
                size="small"
                value={g[3] ? `${g[2]}-${g[3]}` : (g[2] ?? "")}
                onChange={(e) => setGame(i, 2, e.target.value)}
                sx={{ width: 150 }}
              >
                <MenuItem value="">Regular</MenuItem>
                <MenuItem value="playoffs">Playoffs</MenuItem>
                <MenuItem value="toiletbowl">Toilet Bowl</MenuItem>
                <MenuItem value="playoffs-3">3rd place game</MenuItem>
                <MenuItem value="playoffs-5">5th place game</MenuItem>
                <MenuItem value="toiletbowl-7">7th place game</MenuItem>
                <MenuItem value="toiletbowl-9">9th place game</MenuItem>
              </TextField>
            </Stack>
          ))}
          <Button
            variant="outlined"
            disabled={busy || !games.length}
            onClick={() => run("set-matchups", { week: Number(gWeek), games })}
          >
            Save games
          </Button>
        </Section>
      )}

      <Section title="Finish a week">
        <Typography variant="body2" color="textSecondary">
          Locks in each team&apos;s score (starters&apos; points). For the current week it starts from the live ESPN
          points; check them against Yahoo, then close the week.
          {second &&
            " Rounds are weeks 19 to 22 and close on their own. Closing one knocks out its losers and puts their players on waivers, and that can't be undone."}
        </Typography>
        <TextField
          size="small"
          label="Week"
          type="number"
          value={fWeek}
          onChange={(e) => setFWeek(e.target.value)}
          sx={{ width: 100 }}
        />
        <Box
          sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1, width: "100%" }}
        >
          {playing.map((m) => (
            <TextField
              key={m}
              size="small"
              label={m}
              type="number"
              value={scores[m] ?? ""}
              onChange={(e) => setScores((s) => ({ ...s, [m]: e.target.value }))}
            />
          ))}
        </Box>
        <Button
          variant="contained"
          disabled={busy}
          onClick={() =>
            run("finalize-week", {
              week: Number(fWeek),
              scores: Object.fromEntries(playing.map((m) => [m, Number(scores[m])])),
            })
          }
        >
          Close week
        </Button>
      </Section>

      <Section title="Edit team points">
        <Typography variant="body2" color="textSecondary">
          Like Yahoo&apos;s Commissioner → Edit Team Points. Beta scoring already uses −1 for a missed 50+ yard field
          goal, so the Yahoo double-charge fix isn&apos;t needed here.
        </Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
          <TextField
            select
            size="small"
            label="Manager"
            value={aMgr}
            onChange={(e) => setAMgr(e.target.value)}
            sx={{ width: 140 }}
          >
            {managers.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Week"
            type="number"
            value={aWeek}
            onChange={(e) => setAWeek(e.target.value)}
            sx={{ width: 90 }}
          />
          <TextField
            size="small"
            label="Points (+/−)"
            type="number"
            value={aDelta}
            onChange={(e) => setADelta(e.target.value)}
            sx={{ width: 120 }}
          />
          <TextField size="small" label="Note" value={aNote} onChange={(e) => setANote(e.target.value)} />
        </Stack>
        <Button
          variant="outlined"
          disabled={busy || !aMgr}
          onClick={() =>
            run("adjust-points", { manager: aMgr, week: Number(aWeek), delta: Number(aDelta), note: aNote })
          }
        >
          Apply
        </Button>
      </Section>

      <Section title="Set a manager's FAAB">
        <Stack direction="row" spacing={1}>
          <TextField
            select
            size="small"
            label="Manager"
            value={fMgr}
            onChange={(e) => {
              setFMgr(e.target.value);
              setFAmt(String(state.teams[e.target.value]?.faab ?? ""));
            }}
            sx={{ width: 140 }}
          >
            {managers.map((m) => (
              <MenuItem key={m} value={m}>
                {m}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="FAAB $"
            type="number"
            value={fAmt}
            onChange={(e) => setFAmt(e.target.value)}
            sx={{ width: 110 }}
          />
        </Stack>
        <Button
          variant="outlined"
          disabled={busy || !fMgr}
          onClick={() => run("set-faab", { manager: fMgr, faab: Number(fAmt) })}
        >
          Save FAAB
        </Button>
      </Section>

      {second ? (
        <SecondStart />
      ) : (
        <>
          <Section title="Keepers and next season">
            <NextSeason />
          </Section>

          <ResetRosters />
          <Start />
        </>
      )}
    </Box>
  );
}
