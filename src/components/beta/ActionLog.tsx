"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ActionEntry, ActionKind } from "@/lib/beta/actions";
import { loadActions } from "@/lib/beta/client";
import { useBeta } from "./BetaContext";
import { bodyText, Section } from "./ui";

// League office → Action Log: the logged-in manager's own record, newest first (src/lib/beta/actions.ts).
// The server only ever sends him his.

const KINDS: readonly { id: ActionKind; label: string }[] = [
  { id: "lineup", label: "Lineup" },
  { id: "roster", label: "Roster" },
  { id: "waivers", label: "Waivers" },
  { id: "trades", label: "Trades" },
  { id: "faab", label: "FAAB" },
  { id: "bets", label: "Bets" },
  { id: "scores", label: "Scores" },
  { id: "account", label: "Account" },
  { id: "other", label: "Other" },
];
const LABEL = Object.fromEntries(KINDS.map((k) => [k.id, k.label])) as Record<ActionKind, string>;
const PAGE = 50;

const dayOf = (at: number) =>
  new Date(at).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
  });

export default function ActionLog() {
  const { second, me, state } = useBeta();
  const [entries, setEntries] = useState<ActionEntry[] | null | undefined>(undefined);
  const [kind, setKind] = useState<ActionKind | null>(null);
  const [shown, setShown] = useState(PAGE);
  // Again whenever the league changes, so a move made elsewhere shows up.
  useEffect(() => {
    let gone = false;
    loadActions(second ? "ss" : "beta").then((e) => !gone && setEntries((was) => e ?? was ?? null));
    return () => {
      gone = true;
    };
  }, [second, me, state]);

  if (entries === undefined) return <LinearProgress />;
  if (entries === null) return <Alert severity="error">Your action log couldn&apos;t be loaded. Try again.</Alert>;
  const some = kind ? entries.filter((e) => e.kind === kind) : entries;
  const days: { day: string; entries: ActionEntry[] }[] = [];
  for (const e of some.slice(0, shown)) {
    const day = dayOf(e.at);
    if (days.at(-1)?.day !== day) days.push({ day, entries: [] });
    days.at(-1)!.entries.push(e);
  }
  return (
    <Stack spacing={2}>
      <Stack direction="row" role="group" aria-label="Show" sx={{ flexWrap: "wrap", gap: 0.75 }}>
        {[{ id: null, label: "All" }, ...KINDS.filter((k) => entries.some((e) => e.kind === k.id))].map((k) => (
          <Chip
            key={k.label}
            label={k.label}
            size="small"
            aria-pressed={kind === k.id}
            color={kind === k.id ? "primary" : "default"}
            variant={kind === k.id ? "filled" : "outlined"}
            onClick={() => {
              setKind(k.id);
              setShown(PAGE);
            }}
          />
        ))}
      </Stack>
      {!some.length && <Typography color="textSecondary">Nothing yet.</Typography>}
      {days.map((d) => (
        <Section key={d.day} title={d.day}>
          <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
            {d.entries.map((e) => (
              <Entry key={e.id} entry={e} mine={e.by === me} />
            ))}
          </Box>
        </Section>
      ))}
      {some.length > shown && (
        <Button onClick={() => setShown((n) => n + PAGE)} sx={{ alignSelf: "center" }}>
          Show more ({some.length - shown} left)
        </Button>
      )}
    </Stack>
  );
}

function Entry({ entry: e, mine }: { entry: ActionEntry; mine: boolean }) {
  return (
    <Box component="li" sx={{ px: { xs: 1.5, sm: 2 }, py: 1, borderBottom: 1, borderColor: "divider" }}>
      <Typography sx={{ fontSize: "0.75rem" }} color="textSecondary">
        <time dateTime={new Date(e.at).toISOString()}>{timeOf(e.at)}</time> · {LABEL[e.kind]}
        {!mine && (e.by ? ` · by ${e.by}` : e.kind === "account" ? "" : " · automatic")}
        {e.refused && (
          <Box component="span" sx={{ color: "error.main", fontWeight: 700 }}>
            {" "}
            · Didn&apos;t go through
          </Box>
        )}
      </Typography>
      <Typography sx={{ fontSize: bodyText, fontWeight: 600, overflowWrap: "anywhere" }}>{e.text}</Typography>
      {e.detail && (
        <Typography sx={{ fontSize: "0.75rem", overflowWrap: "anywhere" }} color="textSecondary">
          {e.detail}
        </Typography>
      )}
    </Box>
  );
}
