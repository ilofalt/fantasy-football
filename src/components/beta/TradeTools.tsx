"use client";

import { useMemo } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { bestLineup } from "@/lib/beta/lineup";
import { rulesOf } from "@/lib/beta/rules";
import { posTeam } from "@/lib/beta/rules";
import type { BetaState } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { bodyText, Empty, Section, SectionBody } from "./ui";
import { PlayerById } from "./PlayerCard";

/**
 * What a trade does to each team's best lineup this week, from the projections: before and after for
 * every team in it (two or three), and who comes out ahead. Picks and FAAB aren't priced.
 */
export function TradeAnalyzer({
  me,
  parties,
  legs,
}: {
  me: string;
  /** Every team in the trade. */
  parties: string[];
  /** Who sends which players to whom (picks and FAAB are ignored). */
  legs: { from: string; to: string; players: string[] }[];
}) {
  const { state, projOf } = useBeta();
  const rows = useMemo(() => {
    if (!state || parties.some((m) => !state.teams[m])) return null;
    const everyone = parties.flatMap((m) => state.teams[m].roster);
    if (!everyone.some((r) => projOf(r) !== null)) return null;
    const best = (list: typeof everyone) =>
      bestLineup(
        list.map((r) => ({ pos: r.pos, proj: projOf(r) ?? 0 })),
        rulesOf(state).starterSlots,
      );
    return parties.map((m) => {
      const out = legs.filter((l) => l.from === m).flatMap((l) => l.players);
      const inn = legs.filter((l) => l.to === m).flatMap((l) => l.players);
      const before = best(state.teams[m].roster);
      const after = best([
        ...state.teams[m].roster.filter((r) => !out.includes(r.id)),
        ...everyone.filter((r) => inn.includes(r.id)),
      ]);
      return { m, before, after, change: Math.round((after - before) * 10) / 10 };
    });
  }, [state, projOf, parties, legs]);
  if (!rows || !legs.some((l) => l.players.length)) return null;
  const sign = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}`;
  const who = (m: string) => (m === me ? "you" : m);
  const sorted = [...rows].sort((a, b) => b.change - a.change);
  const spread = Math.round((sorted[0].change - sorted[sorted.length - 1].change) * 10) / 10;
  const verdict =
    spread < 0.5
      ? "Close to even this week."
      : rows.length === 2
        ? `Favors ${who(sorted[0].m)} by ${spread.toFixed(2)} projected points a week.`
        : `Helps ${who(sorted[0].m)} most (${sign(sorted[0].change)}) and ${who(sorted[2].m)} least (${sign(sorted[2].change)}).`;
  return (
    <Box sx={{ p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
      <Typography variant="subtitle2">Trade analyzer</Typography>
      {rows.map((r) => (
        <Typography key={r.m} variant="body2">
          {r.m === me ? "Your" : `${r.m}'s`} best lineup: {r.before.toFixed(2)} → {r.after.toFixed(2)}{" "}
          <Box
            component="span"
            sx={{
              fontWeight: 700,
              color: r.change > 0.05 ? "success.main" : r.change < -0.05 ? "error.main" : "text.secondary",
            }}
          >
            ({sign(r.change)})
          </Box>
        </Typography>
      ))}
      <Typography variant="body2" color="textSecondary" sx={{ mt: 0.5 }}>
        {verdict} Uses this week&apos;s projections only; picks and FAAB aren&apos;t counted.
      </Typography>
    </Box>
  );
}

/** Everyone's trade block, and yours to edit. Offers start a trade with the player already chosen. */
export function TradeBlock({
  state,
  me,
  onOffer,
}: {
  state: BetaState;
  me: string;
  /** Opens an offer for the player; none after the trade deadline. */
  onOffer?: (owner: string, playerId: string) => void;
}) {
  const { run, busy } = useBeta();
  const mine = state.teams[me];
  const mineIds = (state.block?.[me] ?? []).filter((id) => mine.roster.some((r) => r.id === id));
  const options = mine.roster.map((r) => ({ id: r.id, label: `${r.name} (${posTeam(state, r)})` }));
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
            <Typography sx={{ px: { xs: 1.5, sm: 2 }, pt: { xs: 0.75, sm: 1 }, fontWeight: 700, fontSize: bodyText }}>
              {m}
            </Typography>
            {ids.map((id) => {
              const r = state.teams[m].roster.find((x) => x.id === id)!;
              return (
                <Stack
                  key={id}
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center", px: { xs: 1.5, sm: 2 }, py: { xs: 0.25, sm: 0.5 } }}
                >
                  <Typography sx={{ flex: 1, fontSize: bodyText }}>
                    <PlayerById id={id} name={r.name} /> ({posTeam(state, r)})
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={!onOffer}
                    onClick={() => onOffer?.(m, id)}
                    sx={{ py: 0, fontSize: "0.75rem" }}
                  >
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
