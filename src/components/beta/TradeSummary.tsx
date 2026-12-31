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
  review: "Accepted · commissioner can veto",
  completed: "Done",
  rejected: "Turned down",
  cancelled: "Withdrawn",
  vetoed: "Vetoed",
  failed: "Fell through",
};

/** A trade's status chip: what happened to it, telling a counter, an expired offer and the deadline apart. */
export function statusLabel(t: BetaTrade): string {
  if (t.status === "rejected" && t.reason?.startsWith("Countered")) return "Countered";
  if (t.status === "cancelled" && t.reason)
    return /expired/i.test(t.reason) ? "Expired" : /deadline/i.test(t.reason) ? "Closed at the deadline" : "Cancelled";
  if (t.status === "review" && t.room) return "Waiting on room";
  return STATUS[t.status];
}

/** A list of what's in one side of a trade, each player clickable. `from` is "from Ray" or "to Ray". */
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
          {from}
        </Box>
      )}
    </>
  );
}

/**
 * What one team gets, grouped by who sends it (the "from" only matters in a three-way trade). With `give`, what
 * it sends instead ("You give"), grouped by who gets it.
 */
export function Gets({
  t,
  m,
  me,
  give = false,
}: {
  t: Pick<BetaTrade, "names"> & { legs: TradeLeg[]; parties: string[] };
  m: string;
  me: string;
  give?: boolean;
}) {
  const legs = t.legs.filter((l) => (give ? l.from : l.to) === m && (l.players.length || l.picks.length || l.faab));
  const three = t.parties.length > 2;
  const you = m === me;
  const verb = give ? (you ? "give" : "gives") : you ? "get" : "gets";
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, minWidth: { xs: 92, sm: 112 }, flexShrink: 0, whiteSpace: "nowrap" }}
      >
        {youOr(m, me)} {verb}
      </Typography>
      <Typography variant="body2" component="div" sx={{ minWidth: 0 }}>
        {legs.length === 0
          ? "nothing"
          : legs.map((l, i) => {
              const other = youOr(give ? l.to : l.from, me).replace(/^You$/, "you");
              return (
                <Box key={i} sx={three ? { display: "block" } : { display: "inline" }}>
                  <AssetList t={t} a={l} from={three ? `${give ? "to" : "from"} ${other}` : undefined} />
                </Box>
              );
            })}
      </Typography>
    </Stack>
  );
}
