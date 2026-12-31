"use client";

import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import ScheduleIcon from "@mui/icons-material/Schedule";
import SendIcon from "@mui/icons-material/Send";
import ManagerAvatar from "@/components/ManagerAvatar";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import {
  activeCount,
  canTalk,
  dropsOf,
  legsOf,
  MAX_TRADE_MESSAGE,
  overAfter,
  partiesOf,
  sentBy,
  threadOf,
  waitingOn,
} from "@/lib/beta/engine";
import {
  deadlineDay,
  deadlineText,
  knockedOut,
  overBy,
  posTeam,
  reviewHours,
  rulesOf,
  tradeDeadline,
} from "@/lib/beta/rules";
import { TRADE_EXPIRY_MS, type BetaState, type BetaTeam, type BetaTrade, type TradeLeg } from "@/lib/beta/types";
import { useBeta, useNow } from "./BetaContext";
import { bodyText, DialogError, Empty, posBadgeSx, Section } from "./ui";
import { TradeAnalyzer, TradeBlock } from "./TradeTools";
import { ReactButton } from "./Chat";
import { LeagueTrades } from "./LeagueMoves";
import { and, Gets, statusLabel, when, youOr } from "./TradeSummary";

// Trades between two or three teams. A trade is a set of legs (what one team sends another); a
// two-team trade is the same thing with only two teams, so everything here handles both.

// --- Building a trade -----------------------------------------------------------------

type Item = { kind: "player" | "pick"; id: string; from: string; to: string };

export interface ProposeInitial {
  to: string;
  getPlayers: string[];
  givePlayers?: string[];
  givePicks?: string[];
  getPicks?: string[];
  giveFaab?: number;
  getFaab?: number;
  /** A whole trade to start from (a counter-offer): its teams and legs. */
  parties?: string[];
  legs?: TradeLeg[];
  /** A trade this one answers: it is turned down when the counter-offer is sent. */
  counterOf?: string;
}

const faabKey = (from: string, to: string) => `${from}>${to}`;

/** The starting point for the builder, from a two-team shortcut or a whole trade. */
function startFrom(
  me: string,
  initial?: ProposeInitial,
): { partners: string[]; items: Item[]; faab: Record<string, number> } {
  if (!initial) return { partners: [""], items: [], faab: {} };
  if (initial.legs && initial.parties) {
    const partners = initial.parties.filter((m) => m !== me);
    const items: Item[] = initial.legs.flatMap((l) => [
      ...l.players.map((id) => ({ kind: "player" as const, id, from: l.from, to: l.to })),
      ...l.picks.map((id) => ({ kind: "pick" as const, id, from: l.from, to: l.to })),
    ]);
    const faab = Object.fromEntries(initial.legs.filter((l) => l.faab).map((l) => [faabKey(l.from, l.to), l.faab]));
    return { partners, items, faab };
  }
  const to = initial.to;
  const items: Item[] = [
    ...(initial.givePlayers ?? []).map((id) => ({ kind: "player" as const, id, from: me, to })),
    ...(initial.givePicks ?? []).map((id) => ({ kind: "pick" as const, id, from: me, to })),
    ...initial.getPlayers.map((id) => ({ kind: "player" as const, id, from: to, to: me })),
    ...(initial.getPicks ?? []).map((id) => ({ kind: "pick" as const, id, from: to, to: me })),
  ];
  const faab: Record<string, number> = {};
  if (initial.giveFaab) faab[faabKey(me, to)] = initial.giveFaab;
  if (initial.getFaab) faab[faabKey(to, me)] = initial.getFaab;
  return { partners: [to], items, faab };
}

/** One team's side of the builder: pick what they send and, in a three-way trade, who it goes to. */
function SendsBox({
  state,
  me,
  m,
  teams,
  items,
  faab,
  onAdd,
  onRemove,
  onRoute,
  onFaab,
}: {
  state: BetaState;
  me: string;
  m: string;
  teams: string[];
  items: Item[];
  faab: Record<string, number>;
  onAdd: (it: Omit<Item, "to">) => void;
  onRemove: (id: string) => void;
  onRoute: (id: string, to: string) => void;
  onFaab: (to: string, n: number) => void;
}) {
  const team: BetaTeam = state.teams[m];
  const mine = items.filter((it) => it.from === m);
  const taken = new Set(mine.map((it) => it.id));
  const others = teams.filter((x) => x !== m);
  const three = teams.length > 2;
  type Opt = { kind: "player" | "pick"; id: string; label: string; group: string; pos?: string };
  const options: Opt[] = [
    ...team.roster.map((r) => ({
      kind: "player" as const,
      id: r.id,
      label: `${r.name} (${posTeam(state, r)})`,
      group: "Players",
      pos: r.pos,
    })),
    ...team.picks.map((p) => ({ kind: "pick" as const, id: p, label: p, group: "Draft picks" })),
  ].filter((o) => !taken.has(o.id));
  const labelOf = (it: Item) => {
    if (it.kind === "pick") return { name: it.id, pos: undefined, meta: "Draft pick" };
    const r = team.roster.find((x) => x.id === it.id);
    return { name: r?.name ?? it.id.split("|")[0], pos: r?.pos, meta: r ? posTeam(state, r) : "" };
  };
  const faabOut = others.reduce((n, o) => n + (faab[faabKey(m, o)] ?? 0), 0);
  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
      <Stack
        direction="row"
        sx={{ px: 1.5, py: 0.75, bgcolor: "action.hover", justifyContent: "space-between", alignItems: "baseline" }}
      >
        <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>{m === me ? "You send" : `${m} sends`}</Typography>
        <Typography color="textSecondary" sx={{ fontSize: "0.75rem" }}>
          {activeCount(team)}/{rulesOf(state).activeSize} active · ${team.faab} FAAB
        </Typography>
      </Stack>
      <Stack spacing={1} sx={{ p: 1.5 }}>
        {mine.map((it) => {
          const l = labelOf(it);
          return (
            <Stack key={it.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Box
                sx={
                  [
                    {
                      width: 40,
                      flexShrink: 0,
                      textAlign: "center",
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      py: 0.25,
                      borderRadius: 2,
                      border: 1,
                    },
                    posBadgeSx(l.pos, l.pos ?? "BN"),
                  ] as SxProps<Theme>
                }
              >
                {l.pos ?? "PICK"}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.85rem" }}>
                  {l.name}
                </Typography>
                <Typography noWrap color="textSecondary" sx={{ fontSize: "0.75rem" }}>
                  {l.meta}
                </Typography>
              </Box>
              {three ? (
                <TextField
                  select
                  size="small"
                  label="To"
                  value={it.to}
                  onChange={(e) => onRoute(it.id, e.target.value)}
                  sx={{ width: 112, flexShrink: 0, "& .MuiSelect-select": { py: 0.5, fontSize: "0.8rem" } }}
                >
                  {others.map((o) => (
                    <MenuItem key={o} value={o}>
                      {youOr(o, me)}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Typography
                  color="textSecondary"
                  sx={{ fontSize: "0.75rem", flexShrink: 0, display: "flex", alignItems: "center", gap: 0.25 }}
                >
                  <ArrowForwardIcon sx={{ fontSize: 14 }} /> {youOr(it.to, me)}
                </Typography>
              )}
              <IconButton size="small" aria-label={`Take ${l.name} out of the trade`} onClick={() => onRemove(it.id)}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Stack>
          );
        })}
        <Autocomplete
          size="small"
          options={options}
          groupBy={(o) => o.group}
          getOptionLabel={(o) => o.label}
          value={null}
          blurOnSelect
          onChange={(_, o) => o && onAdd({ kind: o.kind, id: o.id, from: m })}
          renderInput={(params) => (
            <TextField
              {...params}
              label={
                state.ss
                  ? mine.length
                    ? "Add another player"
                    : "Add a player"
                  : mine.length
                    ? "Add another player or pick"
                    : "Add a player or pick"
              }
            />
          )}
        />
        <Stack direction="row" spacing={1}>
          {others.map((o) => (
            <TextField
              key={o}
              size="small"
              type="number"
              label={three ? `FAAB to ${youOr(o, me)}` : "FAAB"}
              value={faab[faabKey(m, o)] ? String(faab[faabKey(m, o)]) : ""}
              placeholder="$0"
              onChange={(e) => onFaab(o, Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              error={faabOut > team.faab}
              helperText={faabOut > team.faab ? `Only $${team.faab}` : undefined}
              slotProps={{ htmlInput: { min: 0, max: team.faab, inputMode: "numeric" } }}
              sx={{ flex: 1 }}
            />
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}

export function ProposeDialog({ onClose, initial }: { onClose: () => void; initial?: ProposeInitial }) {
  const { me, state, run, busy } = useBeta();
  const [start] = useState(() => startFrom(me ?? "", initial));
  const [partners, setPartners] = useState<string[]>(start.partners);
  const [items, setItems] = useState<Item[]>(start.items);
  const [faab, setFaab] = useState<Record<string, number>>(start.faab);
  const [drops, setDrops] = useState<string[]>([]);
  const [note, setNote] = useState("");
  if (!me || !state) return null;

  const chosen = partners.filter(Boolean);
  const teams = [me, ...chosen];
  const three = teams.length > 2;
  const legs: TradeLeg[] = [];
  for (const from of teams)
    for (const to of teams) {
      if (from === to) continue;
      const these = items.filter((it) => it.from === from && it.to === to);
      const l: TradeLeg = {
        from,
        to,
        players: these.filter((it) => it.kind === "player").map((it) => it.id),
        picks: these.filter((it) => it.kind === "pick").map((it) => it.id),
        faab: faab[faabKey(from, to)] ?? 0,
      };
      if (l.players.length || l.picks.length || l.faab) legs.push(l);
    }
  const names: Record<string, string> = Object.fromEntries(
    teams.flatMap((m) => state.teams[m].roster.map((r) => [r.id, r.name])),
  );
  const sizeAfter = (m: string) =>
    state.teams[m].roster.filter((r) => r.slot !== "IR" && !legs.some((l) => l.from === m && l.players.includes(r.id)))
      .length + legs.filter((l) => l.to === m).reduce((n, l) => n + l.players.length, 0);
  const onIr = new Set(state.teams[me].roster.filter((r) => r.slot === "IR").map((r) => r.id));
  const { activeSize } = rulesOf(state);
  // Second Season has no bench to hold extras: what counts is whether everyone left has a spot he can play.
  const overWith = (gone: string[]) =>
    overBy(state, [
      ...state.teams[me].roster.filter(
        (r) => !gone.includes(r.id) && !legs.some((l) => l.from === me && l.players.includes(r.id)),
      ),
      ...teams.flatMap((m) =>
        state.teams[m].roster
          .filter((r) => legs.some((l) => l.from === m && l.to === me && l.players.includes(r.id)))
          .map((r) => ({ id: r.id, name: r.name, pos: r.pos, team: r.team })),
      ),
    ]);
  const over = state.ss?.cut ? overWith(drops) : sizeAfter(me) - drops.filter((d) => !onIr.has(d)).length - activeSize;
  const needDrops = state.ss?.cut ? overWith([]) : sizeAfter(me) - activeSize;
  const outgoing = new Set(legs.filter((l) => l.from === me).flatMap((l) => l.players));
  const emptyHanded = three ? teams.filter((m) => !legs.some((l) => l.to === m)) : [];
  const brokeTeams = teams.filter(
    (m) => legs.filter((l) => l.from === m).reduce((n, l) => n + l.faab, 0) > state.teams[m].faab,
  );
  const problem = !chosen.length
    ? "Pick a team to trade with."
    : !legs.length
      ? "Add a player, pick or FAAB."
      : emptyHanded.length
        ? `${and(emptyHanded.map((m) => youOr(m, me)))} ${emptyHanded.length > 1 ? "get" : emptyHanded[0] === me ? "get" : "gets"} nothing yet. In a three-way trade every team gets something.`
        : brokeTeams.length
          ? `${and(brokeTeams)} doesn't have that much FAAB.`
          : over > 0
            ? `Drop ${over} more to make room.`
            : null;

  // Changing or removing a team takes its players and picks out of the trade, and anything headed to it.
  const setPartner = (i: number, m: string) => {
    const old = partners[i];
    const next = [...partners];
    if (m) next[i] = m;
    else next.splice(i, 1);
    setPartners(next.length ? next : [""]);
    if (!old) return;
    const stay = [me, ...next.filter(Boolean)];
    setItems((xs) =>
      xs
        .filter((it) => it.from !== old)
        .map((it) => (it.to === old ? { ...it, to: it.from === me ? (stay.find((x) => x !== me) ?? "") : me } : it))
        .filter((it) => it.to && it.to !== it.from),
    );
    setFaab((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !k.split(">").includes(old))));
  };

  const submit = async () => {
    // A counter turns down the offer it answers in the same step (the server does both or neither).
    if (await run("trade", { legs, fromDrops: drops, note, counterOf: initial?.counterOf })) onClose();
  };

  const others = Object.keys(state.teams).filter((m) => m !== me && !knockedOut(state, m));
  return (
    // Three teams side by side need the extra width.
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth={three ? "lg" : "md"} aria-labelledby="trade-title">
      <DialogTitle id="trade-title" sx={{ pb: 1 }}>
        {initial?.counterOf ? "Counter-offer" : three ? "Propose a three-way trade" : "Propose a trade"}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {/* The teams: one partner, and an optional third team. */}
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
            {partners.map((p, i) => (
              <Stack key={i} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                <TextField
                  select
                  size="small"
                  label={i === 0 ? "Trade with" : "Third team"}
                  value={p}
                  onChange={(e) => setPartner(i, e.target.value)}
                  sx={{ minWidth: 150 }}
                >
                  {others
                    .filter((m) => m === p || !partners.includes(m))
                    .map((m) => (
                      <MenuItem key={m} value={m}>
                        {m}
                      </MenuItem>
                    ))}
                </TextField>
                {i > 0 && (
                  <IconButton size="small" aria-label="Back to a two-team trade" onClick={() => setPartner(i, "")}>
                    <CloseIcon fontSize="small" />
                  </IconButton>
                )}
              </Stack>
            ))}
            {partners.length < 2 && chosen.length === 1 && (
              <Button size="small" startIcon={<AddIcon />} onClick={() => setPartners([...partners, ""])}>
                Add a third team
              </Button>
            )}
          </Stack>

          {chosen.length > 0 && (
            <Box
              sx={{
                display: "grid",
                gap: 1.5,
                gridTemplateColumns: { xs: "1fr", md: `repeat(${teams.length}, minmax(0, 1fr))` },
              }}
            >
              {teams.map((m) => (
                <SendsBox
                  key={m}
                  state={state}
                  me={me}
                  m={m}
                  teams={teams}
                  items={items}
                  faab={faab}
                  onAdd={(it) => setItems((xs) => [...xs, { ...it, to: it.from === me ? chosen[0] : me }])}
                  onRemove={(id) => setItems((xs) => xs.filter((x) => x.id !== id))}
                  onRoute={(id, to) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, to } : x)))}
                  onFaab={(to, n) => setFaab((f) => ({ ...f, [faabKey(m, to)]: n }))}
                />
              ))}
            </Box>
          )}

          {legs.length > 0 && (
            <Box sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Who gets what
              </Typography>
              <Stack spacing={0.5}>
                {teams.map((m) => (
                  <Gets key={m} t={{ names, legs, parties: teams }} m={m} me={me} />
                ))}
              </Stack>
            </Box>
          )}

          {needDrops > 0 && (
            <Autocomplete
              multiple
              size="small"
              options={state.teams[me].roster.filter((r) => !outgoing.has(r.id))}
              getOptionLabel={(r) => `${r.name} (${posTeam(state, r)})`}
              value={state.teams[me].roster.filter((r) => drops.includes(r.id))}
              onChange={(_, v) => setDrops(v.map((r) => r.id))}
              renderInput={(params) => <TextField {...params} label={`Drop ${needDrops} to make room`} />}
            />
          )}
          {chosen.length > 0 && <TradeAnalyzer me={me} parties={teams} legs={legs} />}
          <TextField
            size="small"
            multiline
            maxRows={4}
            label={initial?.counterOf ? "Comment on your counter (optional)" : "Message (optional)"}
            helperText="Only the teams in the trade see it."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            slotProps={{ htmlInput: { maxLength: MAX_TRADE_MESSAGE } }}
          />
          <Typography variant="body2" color="textSecondary">
            {initial?.counterOf ? "Sending this turns down the offer you're countering. " : ""}
            {three ? "Both other teams have to accept. " : ""}
            {reviewHours(state) > 0
              ? `Once ${three ? "everyone accepts" : `${chosen[0] || "they"} accept${chosen[0] ? "s" : ""}`}, the commissioner has ${reviewHours(state)} hours to veto it before it goes through.`
              : `It goes through as soon as ${three ? "everyone accepts" : "they accept"}.`}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
        <DialogError />
        {problem && legs.length > 0 && (
          <Typography variant="body2" color="error" sx={{ flex: "1 1 200px" }}>
            {problem}
          </Typography>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy || !!problem} onClick={submit}>
          Send offer
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

// --- Answering a trade -----------------------------------------------------------------

function AcceptDialog({ trade, onClose, onCounter }: { trade: BetaTrade; onClose: () => void; onCounter: () => void }) {
  const { me, state, run, busy } = useBeta();
  const [drops, setDrops] = useState<string[]>([]);
  if (!me || !state) return null;
  const parties = partiesOf(trade);
  const legs = legsOf(trade);
  const mine = state.teams[me];
  const out = sentBy(trade, me);
  const need = overAfter(state, trade, me, []);
  const still = waitingOn(trade).filter((m) => m !== me);
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="accept-title">
      <DialogTitle id="accept-title">
        Accept {trade.from}&apos;s {parties.length > 2 ? "three-way trade" : "offer"}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack spacing={0.5}>
            {[me, ...parties.filter((m) => m !== me)].map((m) => (
              <Gets key={m} t={{ names: trade.names, legs, parties }} m={m} me={me} />
            ))}
          </Stack>
          {need > 0 && (
            <Autocomplete
              multiple
              size="small"
              options={mine.roster.filter((r) => !out.players.includes(r.id))}
              getOptionLabel={(r) => `${r.name} (${posTeam(state, r)})`}
              value={mine.roster.filter((r) => drops.includes(r.id))}
              onChange={(_, v) => setDrops(v.map((r) => r.id))}
              renderInput={(params) => <TextField {...params} label={`Drop ${need} to make room`} />}
            />
          )}
          <TradeAnalyzer me={me} parties={parties} legs={legs} />
          {still.length > 0 && (
            <Typography variant="body2" color="textSecondary">
              {and(still)} still {still.length > 1 ? "have" : "has"} to accept before it goes through.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <DialogError />
        <Button onClick={onClose}>Cancel</Button>
        <Button disabled={busy} onClick={onCounter}>
          Counter
        </Button>
        <Button
          variant="contained"
          disabled={busy || (need > 0 && drops.length < need)}
          onClick={async () =>
            (await run("trade-respond", { tradeId: trade.id, action: "accept", drops })) && onClose()
          }
        >
          Accept
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/**
 * After its review a trade waits for a team that's run out of room (it added a player after saying yes): that team
 * picks who to drop here, and the trade goes through once everyone has room.
 */
function MakeRoomDialog({ trade, onClose }: { trade: BetaTrade; onClose: () => void }) {
  const { me, state, run, busy } = useBeta();
  const [drops, setDrops] = useState<string[]>([]);
  if (!me || !state || !trade.room) return null;
  const parties = partiesOf(trade);
  const legs = legsOf(trade);
  const mine = state.teams[me];
  const out = sentBy(trade, me);
  const already = dropsOf(trade, me);
  const need = overAfter(state, trade, me, already);
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="room-title">
      <DialogTitle id="room-title">Make room for your trade</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">
            You added a player after accepting, so there isn&apos;t room for everyone coming in. Drop {need} by{" "}
            {when(trade.room.until)}, or the trade falls through.
          </Typography>
          <Stack spacing={0.5}>
            {[me, ...parties.filter((m) => m !== me)].map((m) => (
              <Gets key={m} t={{ names: trade.names, legs, parties }} m={m} me={me} />
            ))}
          </Stack>
          <Autocomplete
            multiple
            size="small"
            options={mine.roster.filter((r) => !out.players.includes(r.id) && !already.includes(r.id))}
            getOptionLabel={(r) => `${r.name} (${posTeam(state, r)})`}
            value={mine.roster.filter((r) => drops.includes(r.id))}
            onChange={(_, v) => setDrops(v.map((r) => r.id))}
            renderInput={(params) => <TextField {...params} label={`Drop ${need} to make room`} />}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <DialogError />
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={busy || drops.length < need}
          onClick={async () => (await run("trade-room", { tradeId: trade.id, drops })) && onClose()}
        >
          Drop and finish the trade
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/**
 * A trade's private thread: the offer's note, comments sent with counters, why it was turned down, and
 * anything its teams said to each other. Only the teams in the trade get it from the server.
 */
function TradeThread({ t, me }: { t: BetaTrade; me: string }) {
  const { run, busy } = useBeta();
  const thread = threadOf(t);
  const [text, setText] = useState("");
  const [all, setAll] = useState(false);
  const [writing, setWriting] = useState(false);
  const open = t.status === "proposed" || t.status === "review";
  // When the card opened: close enough for whether the thread is still open (it stays open for days).
  const [now] = useState(() => Date.now());
  const talk = partiesOf(t).includes(me) && canTalk(t, now);
  if (!thread.length && !talk) return null;
  const shown = all ? thread : thread.slice(-3);
  async function send() {
    const body = text.trim();
    if (!body) return;
    if (await run("trade-message", { tradeId: t.id, text: body })) {
      setText("");
      setWriting(false);
    }
  }
  const others = and(partiesOf(t).filter((m) => m !== me));
  return (
    <Box sx={{ mt: 0.75, pl: 1.25, borderLeft: 2, borderColor: "divider" }}>
      {thread.length > shown.length && (
        <Button size="small" onClick={() => setAll(true)} sx={{ textTransform: "none", px: 0.5, minWidth: 0 }}>
          Show all {thread.length} messages
        </Button>
      )}
      <Stack spacing={0.5} component="ul" aria-label="Messages about this trade" sx={{ listStyle: "none", p: 0, m: 0 }}>
        {shown.map((m, i) => (
          <Stack component="li" key={`${m.at}-${i}`} direction="row" spacing={0.75} sx={{ alignItems: "flex-start" }}>
            <ManagerAvatar name={m.manager} size={20} sx={{ width: 20, height: 20, fontSize: 10, mt: 0.25 }} />
            <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>
              <strong>{youOr(m.manager, me)}</strong>
              {m.kind === "counter" ? " countered" : m.kind === "reject" ? " turned it down" : ""}
              {m.text ? `${m.kind ? ": " : " "}${m.text}` : m.kind ? "." : ""}
              <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 0.75 }}>
                {when(m.at)}
              </Typography>
            </Typography>
          </Stack>
        ))}
      </Stack>
      {talk &&
        (writing || (open && thread.length > 0) ? (
          <Stack direction="row" spacing={0.5} sx={{ mt: 0.5, alignItems: "flex-end" }}>
            <TextField
              size="small"
              fullWidth
              multiline
              maxRows={4}
              autoFocus={writing}
              placeholder={`Message ${others}`}
              aria-label={`Message ${others} about this trade`}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, MAX_TRADE_MESSAGE))}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing &&
                  window.matchMedia("(pointer: fine)").matches
                ) {
                  e.preventDefault();
                  send();
                }
              }}
              // Under 16px, an iPhone zooms the page in when the box is tapped.
              sx={{ "& .MuiInputBase-root": { borderRadius: 3, fontSize: { xs: "1rem", sm: bodyText.sm } } }}
            />
            <IconButton
              size="small"
              color="primary"
              aria-label="Send message"
              disabled={busy || !text.trim()}
              // Keep the keyboard up on a phone, as in the chat.
              onMouseDown={(e) => e.preventDefault()}
              onClick={send}
            >
              <SendIcon fontSize="small" />
            </IconButton>
          </Stack>
        ) : (
          <Button
            size="small"
            onClick={() => setWriting(true)}
            sx={{ textTransform: "none", px: 0.5, minWidth: 0, mt: thread.length ? 0.25 : 0 }}
          >
            Message {others}
          </Button>
        ))}
    </Box>
  );
}

/** Turning a trade down (or backing out of one you'd accepted), with a reason if you want to give one. */
function RejectDialog({ trade, backOut, onClose }: { trade: BetaTrade; backOut: boolean; onClose: () => void }) {
  const { run, busy } = useBeta();
  const [reason, setReason] = useState("");
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="decline-title">
      <DialogTitle id="decline-title">
        {backOut
          ? "Back out of this trade?"
          : `Turn down ${trade.from}'s ${partiesOf(trade).length > 2 ? "three-way trade" : "offer"}?`}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          {backOut && (
            <Typography variant="body2" color="textSecondary">
              It&apos;s turned down for everyone.
            </Typography>
          )}
          <TextField
            size="small"
            multiline
            minRows={2}
            maxRows={5}
            autoFocus
            label="Why? (optional)"
            helperText="Only the teams in the trade see it."
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, MAX_TRADE_MESSAGE))}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <DialogError />
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          color="error"
          disabled={busy}
          onClick={async () =>
            (await run("trade-respond", { tradeId: trade.id, action: "reject", reason: reason.trim() })) && onClose()
          }
        >
          {backOut ? "Back out" : "Turn it down"}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/**
 * Where an open offer stands, in one line: whose turn it is, who has said yes, and when it expires if nobody
 * answers. "Your turn. Nicholas hasn't answered yet." or "Waiting on Raymond."
 */
function OfferStatus({ t, me }: { t: BetaTrade; me: string }) {
  const waiting = waitingOn(t);
  const mine = waiting.includes(me);
  const others = waiting.filter((m) => m !== me);
  const yes = partiesOf(t)
    .slice(1)
    .filter((m) => !waiting.includes(m))
    .map((m) => youOr(m, me));
  const text = mine
    ? `Your turn.${others.length ? ` ${and(others)} ${others.length === 1 ? "hasn't" : "haven't"} answered yet.` : ""}`
    : `Waiting on ${and(others)}.`;
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.75, flexWrap: "wrap", rowGap: 0.25 }}>
      {mine ? (
        <ScheduleIcon fontSize="small" color="primary" />
      ) : (
        <ScheduleIcon fontSize="small" sx={{ color: "text.secondary" }} />
      )}
      <Typography variant="body2" sx={{ fontWeight: 700, color: mine ? "primary.main" : "text.primary" }}>
        {text}
        {yes.length > 0 && (
          <Box component="span" sx={{ fontWeight: 400, color: "success.main" }}>
            {" "}
            <CheckCircleIcon sx={{ fontSize: 15, verticalAlign: "-2px" }} /> {and(yes)} accepted.
          </Box>
        )}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        Expires {when(t.createdAt + TRADE_EXPIRY_MS)}
      </Typography>
    </Stack>
  );
}

export default function TradesPanel() {
  const { league, me, state, commissioner, run, busy } = useBeta();
  const [proposing, setProposing] = useState<ProposeInitial | boolean>(false);
  const [accepting, setAccepting] = useState<BetaTrade | null>(null);
  const [rejecting, setRejecting] = useState<{ trade: BetaTrade; backOut: boolean } | null>(null);
  const [making, setMaking] = useState<BetaTrade | null>(null);
  const now = useNow();
  if (!state || !me) return null;
  if (league) return <LeagueTrades />;
  // The trade deadline (none in Second Season): after it, offers can't be made or accepted until next season.
  const deadline = tradeDeadline(state);
  const closed = deadline !== null && now > deadline;

  // Countering opens the builder with the same trade (every team in it), for you to change and send back.
  const counter = (t: BetaTrade) =>
    setProposing({
      to: t.from,
      getPlayers: [],
      parties: [me, ...partiesOf(t).filter((m) => m !== me)],
      legs: legsOf(t),
      counterOf: t.id,
    });
  const isOpen = (t: BetaTrade) => t.status === "proposed" || t.status === "review";
  const yours = state.trades.filter((t) => waitingOn(t).includes(me));
  const open = state.trades.filter((t) => isOpen(t) && !yours.includes(t));
  const done = state.trades.filter((t) => !isOpen(t));

  /** Whose offer a counter answers: "Matthew's offer" ("your offer" if it was yours). */
  const countered = (t: BetaTrade) => {
    const o = state.trades.find((x) => x.id === t.counterOf);
    return o ? (o.from === me ? "your offer" : `${o.from}'s offer`) : "an offer";
  };
  const card = (t: BetaTrade) => {
    const parties = partiesOf(t);
    const legs = legsOf(t);
    const three = parties.length > 2;
    const needsMe = waitingOn(t).includes(me);
    const iAccepted = t.status === "proposed" && (t.accepted ?? []).includes(me);
    return (
      <Box
        key={t.id}
        id={`offer-${t.id}`}
        sx={{
          px: { xs: 1.5, sm: 2 },
          py: { xs: 1, sm: 1.25 },
          borderBottom: 1,
          borderColor: "divider",
          "&:last-of-type": { borderBottom: 0 },
          "& .MuiTypography-body2": { fontSize: bodyText },
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
          <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.85rem", sm: "1rem" } }}>
            {parties.join(" ⇄ ")}
          </Typography>
          {three && <Chip size="small" variant="outlined" label="3-way" />}
          {t.counterOf && <Chip size="small" variant="outlined" color="primary" label={`Counter to ${countered(t)}`} />}
          {/* An open offer says where it stands in a line of its own (OfferStatus). */}
          {t.status !== "proposed" && (
            <Chip
              size="small"
              label={statusLabel(t)}
              color={t.status === "completed" ? "success" : t.status === "review" ? "warning" : "default"}
            />
          )}
          <Typography variant="body2" color="textSecondary">
            {when(t.createdAt)}
          </Typography>
        </Stack>
        {/* Your side first, set apart: what you get and what you give. Then what everyone else gets. */}
        {parties.includes(me) && (
          <Stack
            spacing={0.25}
            sx={{
              mt: 0.75,
              mx: { xs: -0.75, sm: -1 },
              px: { xs: 0.75, sm: 1 },
              py: 0.5,
              borderRadius: 1,
              bgcolor: "action.selected",
            }}
          >
            <Gets t={{ names: t.names, legs, parties }} m={me} me={me} />
            <Gets t={{ names: t.names, legs, parties }} m={me} me={me} give />
          </Stack>
        )}
        <Stack spacing={0.25} sx={{ mt: 0.75 }}>
          {parties
            .filter((m) => m !== me)
            .map((m) => (
              <Gets key={m} t={{ names: t.names, legs, parties }} m={m} me={me} />
            ))}
        </Stack>
        {t.status === "proposed" && <OfferStatus t={t} me={me} />}
        {t.reason && !(t.status === "rejected" && t.reason.startsWith("Countered")) && (
          <Typography variant="body2" color="textSecondary">
            {t.reason}
          </Typography>
        )}
        {t.status === "review" && t.room ? (
          <Typography
            variant="body2"
            sx={t.room.managers.includes(me) ? { color: "warning.main", fontWeight: 600 } : { color: "text.secondary" }}
          >
            {t.room.managers.includes(me)
              ? `The review is over, but you don't have room for everyone coming in. Drop someone by ${when(t.room.until)} or it falls through.`
              : `The review is over. Waiting on ${and(t.room.managers)} to make room by ${when(t.room.until)}, or it falls through.`}
          </Typography>
        ) : (
          t.status === "review" &&
          t.reviewUntil && (
            <Typography variant="body2" color="textSecondary">
              Goes through {when(t.reviewUntil)} unless the commissioner vetoes it.
            </Typography>
          )
        )}
        <TradeThread t={t} me={me} />
        <Stack
          direction="row"
          spacing={1}
          sx={{ mt: 0.75, flexWrap: "wrap", rowGap: 0.5, alignItems: "center", "&:empty": { display: "none" } }}
        >
          {needsMe && (
            <>
              <Button size="small" variant="contained" disabled={busy || closed} onClick={() => setAccepting(t)}>
                Accept
              </Button>
              <Button size="small" disabled={busy || closed} onClick={() => counter(t)}>
                Counter
              </Button>
              <Button size="small" disabled={busy} onClick={() => setRejecting({ trade: t, backOut: false })}>
                Reject
              </Button>
            </>
          )}
          {t.status === "review" && t.room?.managers.includes(me) && (
            <Button size="small" variant="contained" color="warning" disabled={busy} onClick={() => setMaking(t)}>
              Make room
            </Button>
          )}
          {iAccepted && (
            <Button size="small" disabled={busy} onClick={() => setRejecting({ trade: t, backOut: true })}>
              Back out
            </Button>
          )}
          {t.status === "proposed" && t.from === me && (
            <Button
              size="small"
              disabled={busy}
              onClick={() => run("trade-respond", { tradeId: t.id, action: "cancel" })}
            >
              Withdraw
            </Button>
          )}
          {t.status === "review" && commissioner && (
            <>
              <Button
                size="small"
                variant="contained"
                disabled={busy}
                onClick={() => run("trade-review", { tradeId: t.id, action: "approve" })}
              >
                Approve now
              </Button>
              <Button
                size="small"
                color="error"
                disabled={busy}
                onClick={() => run("trade-review", { tradeId: t.id, action: "veto" })}
              >
                Veto
              </Button>
            </>
          )}
          {/* Anyone can react; it posts "Isaiah laughed at Raymond and Matthew's trade" to the league chat. */}
          <Box sx={{ ml: "auto !important" }}>
            <ReactButton target={{ kind: "trade", id: t.id }} />
          </Box>
        </Stack>
      </Box>
    );
  };

  return (
    <Stack spacing={1.5}>
      {/* The trade deadline is Yahoo's, the Saturday after Thanksgiving; Second Season has none. */}
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Typography variant="body2" color="textSecondary" sx={{ fontSize: bodyText }}>
          {closed
            ? deadlineText(deadline)
            : `Trade with one team, or bring in a third.${deadline !== null ? ` The trade deadline is ${deadlineDay(deadline)} at 11:59 PM.` : ""}`}
        </Typography>
        <Button
          size="small"
          variant="contained"
          disabled={closed}
          onClick={() => setProposing(true)}
          sx={{ whiteSpace: "nowrap", flexShrink: 0 }}
        >
          Propose trade
        </Button>
      </Stack>
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" },
          alignItems: "start",
        }}
      >
        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          {yours.length > 0 && (
            <Section title="Waiting on you" meta={`${yours.length} to answer`}>
              {yours.map(card)}
            </Section>
          )}
          {open.length > 0 || yours.length === 0 ? (
            <Section title="Open trades" meta={open.length ? `${open.length} open` : undefined}>
              {open.length ? open.map(card) : <Empty>No open trades.</Empty>}
            </Section>
          ) : null}
          <Section title="History">{done.length ? done.map(card) : <Empty>Nothing yet.</Empty>}</Section>
        </Stack>
        <TradeBlock
          state={state}
          me={me}
          onOffer={closed ? undefined : (owner, id) => setProposing({ to: owner, getPlayers: [id] })}
        />
      </Box>
      {proposing && (
        <ProposeDialog
          onClose={() => setProposing(false)}
          initial={typeof proposing === "object" ? proposing : undefined}
        />
      )}
      {making && <MakeRoomDialog trade={making} onClose={() => setMaking(null)} />}
      {rejecting && (
        <RejectDialog trade={rejecting.trade} backOut={rejecting.backOut} onClose={() => setRejecting(null)} />
      )}
      {accepting && (
        <AcceptDialog
          trade={accepting}
          onClose={() => setAccepting(null)}
          onCounter={() => {
            setAccepting(null);
            counter(accepting);
          }}
        />
      )}
    </Stack>
  );
}
