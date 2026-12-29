"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { activeCount, ownerOf } from "@/lib/beta/engine";
import { overBy, posTeam, rulesOf } from "@/lib/beta/rules";
import { ACTIVE_SIZE, LAST_WEEK, type BetaPlayer, type RosterEntry } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { Section, SectionBody } from "./ui";

const slotName = (s: string) => (s === "BN" ? "Bench" : s === "W/R/T" ? "FLEX" : s);

/** Commissioner: change one team's roster and lineup directly. */
export function RosterEditor() {
  const { state, players, run, busy } = useBeta();
  const [manager, setManager] = useState("");
  const [draft, setDraft] = useState<RosterEntry[] | null>(null);
  if (!state) return null;
  const team = state.teams[manager];
  const roster = draft ?? team?.roster ?? [];
  const pick = (m: string) => {
    setManager(m);
    setDraft(null);
  };
  const add = (p: BetaPlayer | null) =>
    p && setDraft([...roster, { id: p.id, name: p.name, pos: p.pos, team: p.team, slot: "BN" }]);
  const active = team ? activeCount({ ...team, roster }) : 0;
  const { activeSize, slotOrder, slotLimits, eligible } = rulesOf(state);
  // Second Season finds everyone a spot when it saves.
  const fits = !!state.ss?.cut;
  const crowded = fits ? [] : slotOrder.filter((s) => roster.filter((r) => r.slot === s).length > slotLimits[s]);
  const problem = fits
    ? overBy(state, roster) > 0
      ? "Those players don't all fit: QB, RB, WR, TE, FLEX, K and DEF."
      : null
    : active > activeSize
      ? `${active} active players; the limit is ${activeSize}.`
      : crowded.length
        ? `Too many players in ${crowded.map(slotName).join(", ")}.`
        : null;
  const free = players.filter(
    (p) => !roster.some((r) => r.id === p.id) && (!ownerOf(state, p.id) || ownerOf(state, p.id) === manager),
  );
  return (
    <>
      <Typography variant="body2" color="textSecondary">
        Add, drop or move players on any team. Game locks don&apos;t apply. Players you take off go on waivers, and the
        change shows in Activity.
      </Typography>
      <TextField
        select
        size="small"
        label="Manager"
        value={manager}
        onChange={(e) => pick(e.target.value)}
        sx={{ width: 160 }}
      >
        {Object.keys(state.teams).map((m) => (
          <MenuItem key={m} value={m}>
            {m}
          </MenuItem>
        ))}
      </TextField>
      {team && (
        <>
          <Stack data-unsaved={!!draft || undefined} spacing={0.75} sx={{ width: "100%", maxWidth: 520 }}>
            {[...roster]
              .sort((a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot))
              .map((r) => (
                <Stack key={r.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <TextField
                    select
                    size="small"
                    value={r.slot}
                    onChange={(e) => setDraft(roster.map((x) => (x.id === r.id ? { ...x, slot: e.target.value } : x)))}
                    slotProps={{ htmlInput: { "aria-label": `Spot for ${r.name}` } }}
                    sx={{ width: 100, flexShrink: 0 }}
                  >
                    {(slotOrder.includes(r.slot) ? slotOrder : [...slotOrder, r.slot])
                      .filter((s) => eligible[s].includes(r.pos))
                      .map((s) => (
                        <MenuItem key={s} value={s}>
                          {slotName(s)}
                        </MenuItem>
                      ))}
                  </TextField>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: "0.875rem" }}>
                    {r.name}{" "}
                    <Box component="span" sx={{ color: "text.secondary" }}>
                      {posTeam(state, r)}
                    </Box>
                  </Typography>
                  <Button size="small" color="error" onClick={() => setDraft(roster.filter((x) => x.id !== r.id))}>
                    Drop
                  </Button>
                </Stack>
              ))}
          </Stack>
          <Autocomplete
            key={roster.length}
            size="small"
            options={free}
            getOptionLabel={(p) => `${p.name} (${p.pos} · ${p.team})`}
            getOptionKey={(p) => p.id}
            onChange={(_, p) => add(p)}
            renderInput={(params) => <TextField {...params} label="Add a player nobody has" />}
            sx={{ width: "100%", maxWidth: 360 }}
          />
          {problem && <Alert severity="warning">{problem}</Alert>}
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={busy || !draft || !!problem}
              onClick={async () => {
                const list = roster.map((r) => ({
                  player: { id: r.id, name: r.name, pos: r.pos, team: r.team },
                  slot: r.slot,
                }));
                if (await run("edit-roster", { manager, roster: list })) setDraft(null);
              }}
            >
              Save {manager}&apos;s roster
            </Button>
            <Button disabled={!draft} onClick={() => setDraft(null)}>
              Start over
            </Button>
          </Stack>
        </>
      )}
    </>
  );
}

/** Commissioner: put one add, drop, waiver win, trade or roster edit back. */
export function UndoMoves() {
  const { state, run, busy } = useBeta();
  const [all, setAll] = useState(false);
  if (!state) return null;
  const moves = state.log.filter((l) => l.undo && !l.undone);
  return (
    <>
      <Typography variant="body2" color="textSecondary">
        Puts the players, FAAB and picks back where they were before that one move. It won&apos;t work if a player in it
        has moved again since. Only moves made after Dec 21, 2026 can be undone.
      </Typography>
      {moves.length === 0 && <Typography color="textSecondary">Nothing to undo yet.</Typography>}
      <Stack spacing={1} sx={{ width: "100%" }}>
        {moves.slice(0, all ? undefined : 8).map((l) => (
          <Stack
            key={`${l.at}-${l.text}`}
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2">{l.text}</Typography>
              <Typography variant="caption" color="textSecondary">
                {new Date(l.at).toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color="warning"
              disabled={busy}
              sx={{ flexShrink: 0 }}
              onClick={() => window.confirm(`Undo this move?\n\n${l.text}`) && run("undo", { at: l.at, text: l.text })}
            >
              Undo
            </Button>
          </Stack>
        ))}
      </Stack>
      {moves.length > 8 && !all && (
        <Button size="small" onClick={() => setAll(true)}>
          Show all {moves.length}
        </Button>
      )}
    </>
  );
}

/** Commissioner: keeper picks, and rolling the league over to the next season. */
export function NextSeason() {
  const { state, run, busy } = useBeta();
  const [limit, setLimit] = useState<string | null>(null);
  if (!state) return null;
  const k = state.keepers;
  const shown = limit ?? (k ? String(k.limit) : "");
  const over = !!state.scores[String(LAST_WEEK)];
  const n = Number(shown);
  const valid = shown !== "" && Number.isInteger(n) && n >= 0 && n <= ACTIVE_SIZE;
  return (
    <>
      <Typography variant="body2" color="textSecondary">
        Open keeper picks and each manager chooses on My Team. Starting the next season saves this one, keeps only the
        keepers, and resets records, FAAB and waiver order. After the live draft, add everyone&apos;s picks with Edit a
        roster.
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
        <TextField
          size="small"
          label="Keepers per team"
          type="number"
          value={shown}
          onChange={(e) => setLimit(e.target.value)}
          sx={{ width: 150 }}
        />
        <Button
          variant="outlined"
          disabled={busy || !valid}
          onClick={() => run("keeper-rules", { open: !k?.open, limit: n })}
        >
          {k?.open ? "Close keeper picks" : "Open keeper picks"}
        </Button>
        {k?.open && valid && n !== k.limit && (
          <Button disabled={busy} onClick={() => run("keeper-rules", { open: true, limit: n })}>
            Save limit
          </Button>
        )}
      </Stack>
      {k && k.limit > 0 && (
        <Typography variant="body2">
          {Object.keys(state.teams)
            .map(
              (m) =>
                `${m}: ${
                  (k.picks[m] ?? [])
                    .map((id) => state.teams[m].roster.find((r) => r.id === id)?.name)
                    .filter(Boolean)
                    .join(", ") || "none"
                }`,
            )
            .join(" · ")}
        </Typography>
      )}
      <Button
        variant="contained"
        color="warning"
        disabled={busy || !over}
        onClick={() =>
          window.confirm(
            `Start the ${state.season + 1} season? Every player who isn't a keeper goes back to free agency. This can't be undone.`,
          ) && run("next-season")
        }
      >
        Start the {state.season + 1} season
      </Button>
      {!over && (
        <Typography variant="caption" color="textSecondary">
          Opens once Week {LAST_WEEK} is final.
        </Typography>
      )}
    </>
  );
}

/** A manager's keeper picks, on My Team while the commissioner has them open. */
export function KeeperPicks() {
  const { me, state, run, busy } = useBeta();
  const saved = (me && state?.keepers?.picks[me]) || [];
  const [draft, setDraft] = useState<string[] | null>(null);
  if (!me || !state?.keepers) return null;
  const limit = state.keepers.limit;
  const team = state.teams[me];
  const ids = (draft ?? saved).filter((id) => team.roster.some((r) => r.id === id));
  return (
    <Section title="Keepers for next season" meta={`${ids.length} of ${limit}`}>
      <SectionBody>
        <Box
          data-unsaved={!!draft || undefined}
          sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" }, width: "100%" }}
        >
          {team.roster.map((r) => (
            <FormControlLabel
              key={r.id}
              control={
                <Checkbox
                  size="small"
                  checked={ids.includes(r.id)}
                  disabled={busy || (!ids.includes(r.id) && ids.length >= limit)}
                  onChange={(e) => setDraft(e.target.checked ? [...ids, r.id] : ids.filter((x) => x !== r.id))}
                />
              }
              label={`${r.name} (${r.pos})`}
            />
          ))}
        </Box>
        <Button
          variant="contained"
          size="small"
          disabled={busy || !draft}
          onClick={async () => (await run("keepers", { ids })) && setDraft(null)}
        >
          Save keepers
        </Button>
      </SectionBody>
    </Section>
  );
}
