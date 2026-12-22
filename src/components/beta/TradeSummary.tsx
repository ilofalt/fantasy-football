"use client";

import { Fragment, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { BetaTrade, TradeAssets, TradeLeg } from "@/lib/beta/types";
import { PlayerById } from "./PlayerCard";

// What a trade looks like on the page, shared by the Trades tab and the trade offers in League Chat.

export const when = (t: number) =>
  new Date(t).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** "Daniel and Ray", "Daniel, Ray and Zach" */
export const and = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
export const youOr = (m: string, me: string) => (m === me ? "You" : m);

export const STATUS: Record<BetaTrade["status"], string> = {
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
          {" "}
          from {from}
        </Box>
      )}
    </>
  );
}

/** What one team gets, grouped by who sends it (the "from" only matters in a three-way trade). */
export function Gets({
  t,
  m,
  me,
}: {
  t: Pick<BetaTrade, "names"> & { legs: TradeLeg[]; parties: string[] };
  m: string;
  me: string;
}) {
  const incoming = t.legs.filter((l) => l.to === m && (l.players.length || l.picks.length || l.faab));
  const three = t.parties.length > 2;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, minWidth: { xs: 92, sm: 112 }, flexShrink: 0, whiteSpace: "nowrap" }}
      >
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
