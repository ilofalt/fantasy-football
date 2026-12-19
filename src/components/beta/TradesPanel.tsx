"use client";

import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { ROSTER_SIZE, type BetaTrade, type BetaTeam, type TradeAssets } from "@/lib/beta/types";
import { Fragment } from "react";
import { useBeta, useNow } from "./BetaContext";
import { bodyText, Empty, Section } from "./ui";
import { PlayerById } from "./PlayerCard";
import { TradeAnalyzer, TradeBlock } from "./TradeTools";

const when = (t: number) => new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** What one side of a trade sends, with each player's name clickable. */
const label = (t: BetaTrade, a: TradeAssets) => {
  const items = [
    ...a.players.map((id) => <PlayerById key={id} id={id} name={t.names[id]} />),
    ...a.picks.map((p) => <span key={p}>{p}</span>),
    ...(a.faab ? [<span key="faab">${a.faab} FAAB</span>] : []),
  ];
  if (items.length === 0) return "nothing";
  return items.map((x, i) => (
    <Fragment key={i}>
      {i > 0 && ", "}
      {x}
    </Fragment>
  ));
};

const STATUS: Record<BetaTrade["status"], string> = {
  proposed: "Waiting for a reply",
  review: "Accepted · commissioner review",
  completed: "Done",
  rejected: "Turned down",
  cancelled: "Withdrawn",
  vetoed: "Vetoed",
  failed: "Fell through",
};

type Opt = { id: string; label: string };
const playerOpts = (team: BetaTeam): Opt[] => team.roster.map((r) => ({ id: r.id, label: `${r.name} (${r.pos} · ${r.team})` }));

function Picker({ label: lbl, options, value, onChange }: { label: string; options: Opt[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Autocomplete
      multiple
      size="small"
      options={options}
      value={options.filter((o) => value.includes(o.id))}
      getOptionLabel={(o) => o.label}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      onChange={(_, v) => onChange(v.map((o) => o.id))}
      renderInput={(params) => <TextField {...params} label={lbl} />}
    />
  );
}

export interface ProposeInitial {
  to: string;
  getPlayers: string[];
  givePlayers?: string[];
  givePicks?: string[];
  getPicks?: string[];
  giveFaab?: number;
  getFaab?: number;
  /** A trade this one answers: it is turned down when the counter-offer is sent. */
  counterOf?: string;
}

export function ProposeDialog({ onClose, initial }: { onClose: () => void; initial?: ProposeInitial }) {
  const { me, state, run, busy } = useBeta();
  const [to, setTo] = useState(initial?.to ?? "");
  const [givePlayers, setGivePlayers] = useState<string[]>(initial?.givePlayers ?? []);
  const [getPlayers, setGetPlayers] = useState<string[]>(initial?.getPlayers ?? []);
  const [givePicks, setGivePicks] = useState<string[]>(initial?.givePicks ?? []);
  const [getPicks, setGetPicks] = useState<string[]>(initial?.getPicks ?? []);
  const [giveFaab, setGiveFaab] = useState(String(initial?.giveFaab ?? 0));
  const [getFaab, setGetFaab] = useState(String(initial?.getFaab ?? 0));
  const [drops, setDrops] = useState<string[]>([]);
  const [note, setNote] = useState("");
  if (!me || !state) return null;
  const mine = state.teams[me];
  const theirs = to ? state.teams[to] : null;
  const over = mine.roster.length - givePlayers.length + getPlayers.length - ROSTER_SIZE;

  const submit = async () => {
    const ok = await run("trade", {
      to,
      give: { players: givePlayers, picks: givePicks, faab: Number(giveFaab) || 0 },
      get: { players: getPlayers, picks: getPicks, faab: Number(getFaab) || 0 },
      fromDrops: drops,
      note,
    });
    if (ok) {
      if (initial?.counterOf) await run("trade-respond", { tradeId: initial.counterOf, action: "reject" });
      onClose();
    }
  };

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{initial?.counterOf ? "Counter-offer" : "Propose a trade"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField select size="small" label="Trade with" value={to} onChange={(e) => { setTo(e.target.value); setGetPlayers([]); setGetPicks([]); }}>
            {Object.keys(state.teams).filter((m) => m !== me).map((m) => (
              <MenuItem key={m} value={m}>{m}</MenuItem>
            ))}
          </TextField>
          <Typography variant="subtitle2">You send</Typography>
          <Picker label="Players" options={playerOpts(mine)} value={givePlayers} onChange={setGivePlayers} />
          <Picker label="Draft picks" options={mine.picks.map((p) => ({ id: p, label: p }))} value={givePicks} onChange={setGivePicks} />
          <TextField size="small" type="number" label={`FAAB (you have $${mine.faab})`} value={giveFaab} onChange={(e) => setGiveFaab(e.target.value)} />
          {theirs && (
            <>
              <Typography variant="subtitle2">You get from {to}</Typography>
              <Picker label="Players" options={playerOpts(theirs)} value={getPlayers} onChange={setGetPlayers} />
              <Picker label="Draft picks" options={theirs.picks.map((p) => ({ id: p, label: p }))} value={getPicks} onChange={setGetPicks} />
              <TextField size="small" type="number" label={`FAAB (${to} has $${theirs.faab})`} value={getFaab} onChange={(e) => setGetFaab(e.target.value)} />
            </>
          )}
          {over > 0 && (
            <Picker
              label={`Drop ${over} to make room`}
              options={playerOpts(mine).filter((o) => !givePlayers.includes(o.id))}
              value={drops}
              onChange={setDrops}
            />
          )}
          {to && <TradeAnalyzer me={me} other={to} give={givePlayers} get={getPlayers} />}
          <TextField size="small" label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 280 } }} />
          <Typography variant="body2" color="text.secondary">
            If {to || "they"} accept, the commissioner has {state.settings.tradeReviewHours} hours to reject it before it goes through.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy || !to || (over > 0 && drops.length < over)} onClick={submit}>
          Send offer
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

function AcceptDialog({ trade, onClose }: { trade: BetaTrade; onClose: () => void }) {
  const { me, state, run, busy } = useBeta();
  const [drops, setDrops] = useState<string[]>([]);
  if (!me || !state) return null;
  const mine = state.teams[me];
  const over = mine.roster.length - trade.get.players.length + trade.give.players.length - ROSTER_SIZE;
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Accept {trade.from}&apos;s offer</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography>
            You get {label(trade, trade.give)}. You send {label(trade, trade.get)}.
          </Typography>
          {over > 0 && (
            <Picker label={`Drop ${over} to make room`} options={playerOpts(mine).filter((o) => !trade.get.players.includes(o.id))} value={drops} onChange={setDrops} />
          )}
          <TradeAnalyzer me={me} other={trade.from} give={trade.get.players} get={trade.give.players} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={busy || (over > 0 && drops.length < over)}
          onClick={async () => (await run("trade-respond", { tradeId: trade.id, action: "accept", drops })) && onClose()}
        >
          Accept
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

export default function TradesPanel() {
  const { me, state, commissioner, run, busy } = useBeta();
  const now = useNow();
  const [proposing, setProposing] = useState<ProposeInitial | boolean>(false);
  const [accepting, setAccepting] = useState<BetaTrade | null>(null);
  if (!state || !me) return null;

  const open = state.trades.filter((t) => t.status === "proposed" || t.status === "review");
  const done = state.trades.filter((t) => t.status !== "proposed" && t.status !== "review");
  const deadline = state.settings.tradeDeadline ? Date.parse(state.settings.tradeDeadline) : null;
  const closed = deadline !== null && now > deadline;

  const card = (t: BetaTrade) => (
    <Box key={t.id} sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1, sm: 1.25 }, borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 }, "& .MuiTypography-body2": { fontSize: bodyText } }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
        <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.85rem", sm: "1rem" } }}>
          {t.from} ⇄ {t.to}
        </Typography>
        <Chip size="small" label={STATUS[t.status]} color={t.status === "completed" ? "success" : t.status === "review" ? "warning" : "default"} />
        <Typography variant="body2" color="text.secondary">
          {when(t.createdAt)}
        </Typography>
      </Stack>
      <Typography variant="body2" sx={{ mt: 0.5 }}>
        {t.from} sends: {label(t, t.give)}
      </Typography>
      <Typography variant="body2">
        {t.to} sends: {label(t, t.get)}
      </Typography>
      {t.note && (
        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: "italic" }}>
          “{t.note}”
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
      <Stack direction="row" spacing={1} sx={{ mt: 0.75, "&:empty": { display: "none" } }}>
        {t.status === "proposed" && t.to === me && (
          <>
            <Button size="small" variant="contained" disabled={busy} onClick={() => setAccepting(t)}>
              Accept
            </Button>
            <Button
              size="small"
              disabled={busy || closed}
              onClick={() =>
                setProposing({
                  to: t.from,
                  getPlayers: t.give.players,
                  getPicks: t.give.picks,
                  getFaab: t.give.faab,
                  givePlayers: t.get.players,
                  givePicks: t.get.picks,
                  giveFaab: t.get.faab,
                  counterOf: t.id,
                })
              }
            >
              Counter
            </Button>
            <Button size="small" disabled={busy} onClick={() => run("trade-respond", { tradeId: t.id, action: "reject" })}>
              Reject
            </Button>
          </>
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
      </Stack>
    </Box>
  );

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Chip
          size="small"
          variant={closed ? "filled" : "outlined"}
          color={closed ? "warning" : "default"}
          label={
            deadline !== null
              ? `Deadline ${new Date(deadline).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}${closed ? " (passed)" : ""}`
              : "No trade deadline"
          }
        />
        <Button size="small" variant="contained" disabled={closed} onClick={() => setProposing(true)} sx={{ whiteSpace: "nowrap", flexShrink: 0 }}>
          Propose trade
        </Button>
      </Stack>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" }, alignItems: "start" }}>
        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          <Section title="Open trades" meta={open.length ? `${open.length} waiting` : undefined}>
            {open.length ? open.map(card) : <Empty>No open trades.</Empty>}
          </Section>
          <Section title="History">{done.length ? done.map(card) : <Empty>Nothing yet.</Empty>}</Section>
        </Stack>
        <TradeBlock state={state} me={me} onOffer={(owner, id) => setProposing({ to: owner, getPlayers: [id] })} />
      </Box>
      {proposing && <ProposeDialog onClose={() => setProposing(false)} initial={typeof proposing === "object" ? proposing : undefined} />}
      {accepting && <AcceptDialog trade={accepting} onClose={() => setAccepting(null)} />}
    </Stack>
  );
}
