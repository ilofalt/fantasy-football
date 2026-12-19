"use client";

import { useMemo } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { bestLineup } from "@/lib/beta/lineup";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { bodyText, Empty, Section, SectionBody } from "./ui";
import { PlayerById } from "./PlayerCard";

/**
 * What a trade does to each side's best lineup this week, from the projections: your best lineup before
 * and after, theirs the same, and which side comes out ahead. Picks and FAAB aren't priced; they're shown
 * for what they are.
 */
export function TradeAnalyzer({
  me,
  other,
  give,
  get,
}: {
  me: string;
  other: string;
  /** Player ids `me` sends. */
  give: string[];
  /** Player ids `me` receives. */
  get: string[];
}) {
  const { state, projOf } = useBeta();
  const result = useMemo(() => {
    if (!state || !state.teams[me] || !state.teams[other]) return null;
    const list = (m: string, out: string[], inn: string[]) => {
      const keep = state.teams[m].roster.filter((r) => !out.includes(r.id));
      const arriving = [...state.teams[me].roster, ...state.teams[other].roster].filter((r) => inn.includes(r.id));
      return [...keep, ...arriving].map((r) => ({ pos: r.pos, proj: projOf(r) ?? 0 }));
    };
    const roster = (m: string) => state.teams[m].roster.map((r) => ({ pos: r.pos, proj: projOf(r) ?? 0 }));
    const any = [...state.teams[me].roster, ...state.teams[other].roster].some((r) => projOf(r) !== null);
    if (!any) return null;
    return {
      meBefore: bestLineup(roster(me)),
      meAfter: bestLineup(list(me, give, get)),
      otherBefore: bestLineup(roster(other)),
      otherAfter: bestLineup(list(other, get, give)),
    };
  }, [state, projOf, me, other, give, get]);
  if (!result || (give.length === 0 && get.length === 0)) return null;
  const mine = Math.round((result.meAfter - result.meBefore) * 10) / 10;
  const theirs = Math.round((result.otherAfter - result.otherBefore) * 10) / 10;
  const sign = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;
  const edge = Math.round((mine - theirs) * 10) / 10;
  return (
    <Box sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 1 }}>
      <Typography variant="subtitle2">Trade analyzer</Typography>
      <Typography variant="body2">
        Your best lineup: {result.meBefore.toFixed(1)} → {result.meAfter.toFixed(1)} ({sign(mine)})
      </Typography>
      <Typography variant="body2">
        {other}&apos;s best lineup: {result.otherBefore.toFixed(1)} → {result.otherAfter.toFixed(1)} ({sign(theirs)})
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
        {Math.abs(edge) < 0.5 ? "Close to even this week." : edge > 0 ? `Favors you by ${edge.toFixed(1)} projected points a week.` : `Favors ${other} by ${(-edge).toFixed(1)} projected points a week.`}{" "}
        Uses this week&apos;s projections only; picks and FAAB aren&apos;t counted.
      </Typography>
    </Box>
  );
}

/** Everyone's trade block, and yours to edit. Offers start a trade with the player already chosen. */
export function TradeBlock({ state, me, onOffer }: { state: BetaState; me: string; onOffer: (owner: string, playerId: string) => void }) {
  const { run, busy } = useBeta();
  const mine = state.teams[me];
  const mineIds = (state.block?.[me] ?? []).filter((id) => mine.roster.some((r) => r.id === id));
  const options = mine.roster.map((r) => ({ id: r.id, label: `${r.name} (${r.pos} · ${r.team})` }));
  const others = Object.entries(state.block ?? {})
    .filter(([m]) => m !== me && state.teams[m])
    .map(([m, ids]) => [m, ids.filter((id) => state.teams[m].roster.some((r) => r.id === id))] as const)
    .filter(([, ids]) => ids.length);
  return (
    <Section title="Trade block">
      <SectionBody sx={{ alignItems: "stretch" }}>
        <Autocomplete
          multiple
          size="small"
          options={options}
          value={options.filter((o) => mineIds.includes(o.id))}
          getOptionLabel={(o) => o.label}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, v) => run("trade-block", { ids: v.map((o) => o.id) })}
          disabled={busy}
          renderInput={(params) => <TextField {...params} label="Players you're shopping" />}
        />
      </SectionBody>
      {others.length === 0 ? (
        <Empty>Nobody else has put anyone on the block.</Empty>
      ) : (
        others.map(([m, ids]) => (
          <Box key={m} sx={{ borderTop: 1, borderColor: "divider" }}>
            <Typography sx={{ px: { xs: 1.5, sm: 2 }, pt: { xs: 0.75, sm: 1 }, fontWeight: 700, fontSize: bodyText }}>{m}</Typography>
            {ids.map((id) => {
              const r = state.teams[m].roster.find((x) => x.id === id)!;
              return (
                <Stack key={id} direction="row" spacing={1} sx={{ alignItems: "center", px: { xs: 1.5, sm: 2 }, py: { xs: 0.25, sm: 0.5 } }}>
                  <Typography sx={{ flex: 1, fontSize: bodyText }}>
                    <PlayerById id={id} name={r.name} /> ({r.pos} · {r.team})
                  </Typography>
                  <Button size="small" variant="outlined" onClick={() => onOffer(m, id)} sx={{ py: 0, fontSize: "0.72rem" }}>
                    Make an offer
                  </Button>
                </Stack>
              );
            })}
          </Box>
        ))
      )}
    </Section>
  );
}
