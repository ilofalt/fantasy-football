"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { FAAB_UPDATED } from "@/content/faab";
import { yahooActivity } from "@/lib/beta/yahoo";
import type { BetaState } from "@/lib/beta/types";
import { TransactionList } from "./LeaguePanel";
import { bodyText, DenseTable, Empty, Note, Section, SectionBody } from "./ui";
import YahooLock from "./YahooLock";

// The league site's Waivers and Trades pages: what happened on Yahoo, with the moves themselves greyed out
// (they're made on Yahoo). The beta's own versions are in MarketPanels and TradesPanel.

const grid = {
  display: "grid",
  gap: 1.5,
  gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" },
  alignItems: "start",
};

export function LeagueWaivers({ me, state }: { me: string; state: BetaState }) {
  const teams = Object.values(state.teams).sort((a, b) => b.faab - a.faab || a.manager.localeCompare(b.manager));
  const moves = yahooActivity(state.season).filter((l) => l.kind !== "trade");
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Chip size="small" color="primary" label={`FAAB $${state.teams[me].faab}`} />
        <YahooLock sx={{ ml: "auto !important" }}>
          <Button size="small" variant="contained">
            Place a claim
          </Button>
        </YahooLock>
      </Stack>
      <Box sx={grid}>
        <Section title="Pickups and drops" meta="The notable ones">
          <TransactionList entries={moves.slice(0, 40)} dateOnly />
          <Note>
            From Yahoo, added in the weekly update. The write-ups are on <Link href="#waiverwire">Waiver Wire</Link>.
          </Note>
        </Section>
        <Section title="FAAB left">
          <DenseTable>
            <TableBody>
              {teams.map((t) => (
                <TableRow key={t.manager} selected={t.manager === me}>
                  <TableCell sx={{ fontWeight: t.manager === me ? 700 : 500 }}>{t.manager}</TableCell>
                  <TableCell align="right">${t.faab}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DenseTable>
          <Note>As of {FAAB_UPDATED}.</Note>
        </Section>
      </Box>
    </Stack>
  );
}

export function LeagueTrades() {
  const trades = yahooActivity().filter((l) => l.kind === "trade");
  return (
    <Stack spacing={1.5}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ fontSize: bodyText }}>
          Every trade made on Yahoo this season.
        </Typography>
        <YahooLock>
          <Button size="small" variant="contained" sx={{ whiteSpace: "nowrap" }}>
            Propose trade
          </Button>
        </YahooLock>
      </Stack>
      <Box sx={grid}>
        <Section title="Trades this season" meta={`${trades.length} made`}>
          <TransactionList entries={trades} dateOnly empty="No trades yet." />
          <Note>
            See who&apos;s winning each one on <Link href="#tradetracker">Track Trades</Link>.
          </Note>
        </Section>
        <Section title="Trade block">
          <Empty>Shopping someone? Put him on the block on Yahoo.</Empty>
          <SectionBody>
            <YahooLock>
              <Button size="small" variant="outlined">
                Add to the block
              </Button>
            </YahooLock>
          </SectionBody>
        </Section>
      </Box>
    </Stack>
  );
}
