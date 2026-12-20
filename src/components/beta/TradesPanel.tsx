"use client";

import { Fragment, useState, type ReactNode } from "react";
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
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { legsOf, partiesOf, sentBy, sentTo, waitingOn } from "@/lib/beta/engine";
import { ROSTER_SIZE, type BetaState, type BetaTeam, type BetaTrade, type TradeAssets, type TradeLeg } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { bodyText, DialogError, Empty, posBadgeSx, Section } from "./ui";
import { PlayerById } from "./PlayerCard";
import { TradeAnalyzer, TradeBlock } from "./TradeTools";
import { ReactButton } from "./Chat";

// Trades between two or three teams. A trade is a set of legs (what one team sends another); a
// two-team trade is the same thing with only two teams, so everything here handles both.

const when = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** "Daniel and Ray", "Daniel, Ray and Zach" */
const and = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const youOr = (m: string, me: string) => (m === me ? "You" : m);

const STATUS: Record<BetaTrade["status"], string> = {
  proposed: "Waiting for replies",
  review: "Accepted · commissioner review",
  completed: "Done",
  rejected: "Turned down",
  cancelled: "Withdrawn",
  vetoed: "Vetoed",
  failed: "Fell through",
};

/** A list of what's in one side of a trade, each player clickable. */
function AssetList({ t, a, from }: { t: Pick<BetaTrade, "names">; a: TradeAssets; from?: string }) {
  const items: ReactNode[] = [
    ...a.players.map((id) => <PlayerById key={id} id={id} name={t.names[id]} />),
    ...a.picks.map((p) => <span key={p}>{p}</span>),
    ...(a.faab ? [<span key="faab">${a.faab} FAAB</span>] : []),
  ];
  if (items.length === 0) return <>nothing</>;
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={i}>
          {i > 0 && ", "}
          {x}
        </Fragment>
      ))}
      {from && (
        <Box component="span" sx={{ color: "text.secondary" }}>
          {" "}from {from}
        </Box>
      )}
    </>
  );
}

/** What one team gets, grouped by who sends it (the "from" only matters in a three-way trade). */
function Gets({ t, m, me }: { t: Pick<BetaTrade, "names"> & { legs: TradeLeg[]; parties: string[] }; m: string; me: string }) {
  const incoming = t.legs.filter((l) => l.to === m && (l.players.length || l.picks.length || l.faab));
  const three = t.parties.length > 2;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
      <Typography variant="body2" sx={{ fontWeight: 700, minWidth: { xs: 92, sm: 112 }, flexShrink: 0, whiteSpace: "nowrap" }}>
        {youOr(m, me)} {m === me ? "get" : "gets"}
      </Typography>
      <Typography variant="body2" component="div" sx={{ minWidth: 0 }}>
        {incoming.length === 0
          ? "nothing"
          : incoming.map((l, i) => (
              <Box key={i} sx={three ? { display: "block" } : { display: "inline" }}>
                <AssetList t={t} a={l} from={three ? youOr(l.from, me).replace(/^You$/, "you") : undefined} />
              </Box>
            ))}
      </Typography>
    </Stack>
  );
}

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
function startFrom(me: string, initial?: ProposeInitial): { partners: string[]; items: Item[]; faab: Record<string, number> } {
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
    ...team.roster.map((r) => ({ kind: "player" as const, id: r.id, label: `${r.name} (${r.pos} · ${r.team})`, group: "Players", pos: r.pos })),
    ...team.picks.map((p) => ({ kind: "pick" as const, id: p, label: p, group: "Draft picks" })),
  ].filter((o) => !taken.has(o.id));
  const labelOf = (it: Item) => {
    if (it.kind === "pick") return { name: it.id, pos: undefined, meta: "Draft pick" };
    const r = team.roster.find((x) => x.id === it.id);
    return { name: r?.name ?? it.id.split("|")[0], pos: r?.pos, meta: r ? `${r.pos} · ${r.team}` : "" };
  };
  const faabOut = others.reduce((n, o) => n + (faab[faabKey(m, o)] ?? 0), 0);
  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 2, overflow: "hidden" }}>
      <Stack direction="row" sx={{ px: 1.5, py: 0.75, bgcolor: "action.hover", justifyContent: "space-between", alignItems: "baseline" }}>
        <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>{m === me ? "You send" : `${m} sends`}</Typography>
        <Typography color="text.secondary" sx={{ fontSize: "0.75rem" }}>
          {team.roster.length}/{ROSTER_SIZE} players · ${team.faab} FAAB
        </Typography>
      </Stack>
      <Stack spacing={1} sx={{ p: 1.5 }}>
        {mine.map((it) => {
          const l = labelOf(it);
          return (
            <Stack key={it.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Box
                sx={[{ width: 40, flexShrink: 0, textAlign: "center", fontSize: "0.68rem", fontWeight: 700, py: 0.25, borderRadius: 2, border: 1 }, posBadgeSx(l.pos, l.pos ?? "BN")] as SxProps<Theme>}
              >
                {l.pos ?? "PICK"}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 600, fontSize: "0.85rem" }}>
                  {l.name}
                </Typography>
                <Typography noWrap color="text.secondary" sx={{ fontSize: "0.7rem" }}>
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
                <Typography color="text.secondary" sx={{ fontSize: "0.75rem", flexShrink: 0, display: "flex", alignItems: "center", gap: 0.25 }}>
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
          renderInput={(params) => <TextField {...params} label={mine.length ? "Add another player or pick" : "Add a player or pick"} />}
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
  const names: Record<string, string> = Object.fromEntries(teams.flatMap((m) => state.teams[m].roster.map((r) => [r.id, r.name])));
  const sizeAfter = (m: string) =>
    state.teams[m].roster.length - legs.filter((l) => l.from === m).reduce((n, l) => n + l.players.length, 0) + legs.filter((l) => l.to === m).reduce((n, l) => n + l.players.length, 0);
  const over = sizeAfter(me) - drops.length - ROSTER_SIZE;
  const needDrops = sizeAfter(me) - ROSTER_SIZE;
  const outgoing = new Set(legs.filter((l) => l.from === me).flatMap((l) => l.players));
  const emptyHanded = three ? teams.filter((m) => !legs.some((l) => l.to === m)) : [];
  const brokeTeams = teams.filter((m) => legs.filter((l) => l.from === m).reduce((n, l) => n + l.faab, 0) > state.teams[m].faab);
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
        .map((it) => (it.to === old ? { ...it, to: it.from === me ? stay.find((x) => x !== me) ?? "" : me } : it))
        .filter((it) => it.to && it.to !== it.from)
    );
    setFaab((f) => Object.fromEntries(Object.entries(f).filter(([k]) => !k.split(">").includes(old))));
  };

  const submit = async () => {
    // A counter turns down the offer it answers in the same step (the server does both or neither).
    if (await run("trade", { legs, fromDrops: drops, note, counterOf: initial?.counterOf })) onClose();
  };

  const others = Object.keys(state.teams).filter((m) => m !== me);
  return (
    // Three teams side by side need the extra width.
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth={three ? "lg" : "md"}>
      <DialogTitle sx={{ pb: 1 }}>{initial?.counterOf ? "Counter-offer" : three ? "Propose a three-way trade" : "Propose a trade"}</DialogTitle>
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
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: `repeat(${teams.length}, minmax(0, 1fr))` } }}>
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
              getOptionLabel={(r) => `${r.name} (${r.pos} · ${r.team})`}
              value={state.teams[me].roster.filter((r) => drops.includes(r.id))}
              onChange={(_, v) => setDrops(v.map((r) => r.id))}
              renderInput={(params) => <TextField {...params} label={`Drop ${needDrops} to make room`} />}
            />
          )}
          {chosen.length > 0 && <TradeAnalyzer me={me} parties={teams} legs={legs} />}
          <TextField size="small" label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 280 } }} />
          <Typography variant="body2" color="text.secondary">
            {initial?.counterOf ? "Sending this turns down the offer you're countering. " : ""}
            {three ? "Both other teams have to accept. " : ""}
            {state.settings.tradeReviewHours > 0
              ? `Once ${three ? "everyone accepts" : `${chosen[0] || "they"} accept${chosen[0] ? "s" : ""}`}, the commissioner has ${state.settings.tradeReviewHours} hours to reject it before it goes through.`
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
  const need = mine.roster.length - out.players.length + sentTo(trade, me).players.length - ROSTER_SIZE;
  const still = waitingOn(trade).filter((m) => m !== me);
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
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
              getOptionLabel={(r) => `${r.name} (${r.pos} · ${r.team})`}
              value={mine.roster.filter((r) => drops.includes(r.id))}
              onChange={(_, v) => setDrops(v.map((r) => r.id))}
              renderInput={(params) => <TextField {...params} label={`Drop ${need} to make room`} />}
            />
          )}
          <TradeAnalyzer me={me} parties={parties} legs={legs} />
          {still.length > 0 && (
            <Typography variant="body2" color="text.secondary">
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
          onClick={async () => (await run("trade-respond", { tradeId: trade.id, action: "accept", drops })) && onClose()}
        >
          Accept
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/** Each other team in an open trade, and whether they've said yes. */
function Replies({ t, me }: { t: BetaTrade; me: string }) {
  const waiting = waitingOn(t);
  return (
    <Stack direction="row" spacing={0.75} sx={{ flexWrap: "wrap", rowGap: 0.5, mt: 0.75 }}>
      {partiesOf(t)
        .slice(1)
        .map((m) => {
          const yes = !waiting.includes(m);
          return (
            <Chip
              key={m}
              size="small"
              variant="outlined"
              color={yes ? "success" : "default"}
              icon={yes ? <CheckCircleIcon /> : <ScheduleIcon />}
              label={`${youOr(m, me)} · ${yes ? "accepted" : "waiting"}`}
            />
          );
        })}
    </Stack>
  );
}

export default function TradesPanel() {
  const { me, state, commissioner, run, busy } = useBeta();
  const [proposing, setProposing] = useState<ProposeInitial | boolean>(false);
  const [accepting, setAccepting] = useState<BetaTrade | null>(null);
  if (!state || !me) return null;

  // Countering opens the builder with the same trade (every team in it), for you to change and send back.
  const counter = (t: BetaTrade) =>
    setProposing({ to: t.from, getPlayers: [], parties: [me, ...partiesOf(t).filter((m) => m !== me)], legs: legsOf(t), counterOf: t.id });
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
      <Box key={t.id} sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1, sm: 1.25 }, borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 }, "& .MuiTypography-body2": { fontSize: bodyText } }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
          <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.85rem", sm: "1rem" } }}>{parties.join(" ⇄ ")}</Typography>
          {three && <Chip size="small" variant="outlined" label="3-way" />}
          {t.counterOf && <Chip size="small" variant="outlined" color="primary" label={`Counter to ${countered(t)}`} />}
          <Chip size="small" label={STATUS[t.status]} color={t.status === "completed" ? "success" : t.status === "review" ? "warning" : "default"} />
          <Typography variant="body2" color="text.secondary">
            {when(t.createdAt)}
          </Typography>
        </Stack>
        <Stack spacing={0.25} sx={{ mt: 0.75 }}>
          {parties.map((m) => (
            <Gets key={m} t={{ names: t.names, legs, parties }} m={m} me={me} />
          ))}
        </Stack>
        {t.status === "proposed" && <Replies t={t} me={me} />}
        {t.note && (
          <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic", mt: 0.5 }}>
            “{t.note}” — {t.from}
          </Typography>
        )}
        {t.reason && (
          <Typography variant="body2" color="text.secondary">
            {t.reason}
          </Typography>
        )}
        {t.status === "review" && t.reviewUntil && (
          <Typography variant="body2" color="text.secondary">
            Goes through {when(t.reviewUntil)} unless the commissioner rejects it.
          </Typography>
        )}
        <Stack direction="row" spacing={1} sx={{ mt: 0.75, flexWrap: "wrap", rowGap: 0.5, alignItems: "center", "&:empty": { display: "none" } }}>
          {needsMe && (
            <>
              <Button size="small" variant="contained" disabled={busy} onClick={() => setAccepting(t)}>
                Accept
              </Button>
              <Button size="small" disabled={busy} onClick={() => counter(t)}>
                Counter
              </Button>
              <Button size="small" disabled={busy} onClick={() => run("trade-respond", { tradeId: t.id, action: "reject" })}>
                Reject
              </Button>
            </>
          )}
          {iAccepted && (
            <Button size="small" disabled={busy} onClick={() => window.confirm("Back out of this trade? It's turned down for everyone.") && run("trade-respond", { tradeId: t.id, action: "reject" })}>
              Back out
            </Button>
          )}
          {t.status === "proposed" && t.from === me && (
            <Button size="small" disabled={busy} onClick={() => run("trade-respond", { tradeId: t.id, action: "cancel" })}>
              Withdraw
            </Button>
          )}
          {t.status === "review" && commissioner && (
            <>
              <Button size="small" variant="contained" disabled={busy} onClick={() => run("trade-review", { tradeId: t.id, action: "approve" })}>
                Approve now
              </Button>
              <Button size="small" color="error" disabled={busy} onClick={() => run("trade-review", { tradeId: t.id, action: "veto" })}>
                Reject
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
      {/* No trade deadline in the beta: trades are open all season. */}
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: bodyText }}>
          Trade with one team, or bring in a third.
        </Typography>
        <Button size="small" variant="contained" onClick={() => setProposing(true)} sx={{ whiteSpace: "nowrap", flexShrink: 0 }}>
          Propose trade
        </Button>
      </Stack>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" }, alignItems: "start" }}>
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
        <TradeBlock state={state} me={me} onOffer={(owner, id) => setProposing({ to: owner, getPlayers: [id] })} />
      </Box>
      {proposing && <ProposeDialog onClose={() => setProposing(false)} initial={typeof proposing === "object" ? proposing : undefined} />}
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
