import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { tradeHistory } from "@/content/tradeHistory";
import { trades, TRADES_UPDATED } from "@/content/trades";
import { history } from "@/content/history";
import { weeklyData } from "@/content/weekly";
import { REGULAR_SEASON_WEEKS } from "@/lib/season/config";
import { formatPoints, formatRecord, playerTotal, recordSinceTrade, sideTotal } from "@/lib/trades/score";
import type { Trade, TradeSide } from "@/lib/trades/types";
import { whatIf, type WhatIfSide } from "@/lib/trades/whatIf";
import { permalinkHash } from "@/lib/permalink";
import { ArticleCard, formatDate } from "./News";
import Permalink from "./Permalink";
import TradeWhatIf, { toneColor, verdictOf } from "./TradeWhatIf";

/**
 * Net points per manager across all trades: points received minus points given up. With `whatIfs`, also
 * the games his trades won him minus the games they cost him (each trade judged on its own).
 */
export function tradeLedger(
  list: Trade[],
  whatIfs?: ReadonlyMap<string, [WhatIfSide, WhatIfSide]>,
): { manager: string; net: number; trades: number; wins?: number }[] {
  const byManager = new Map<string, { net: number; trades: number; wins?: number }>();
  for (const trade of list) {
    const [a, b] = trade.sides;
    for (const [side, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const entry = byManager.get(side.manager) ?? { net: 0, trades: 0 };
      entry.net += sideTotal(side) - sideTotal(other);
      entry.trades += 1;
      const w = whatIfs?.get(trade.id)?.find((s) => s.manager === side.manager);
      if (whatIfs) entry.wins = (entry.wins ?? 0) + (w?.winsGained ?? 0);
      byManager.set(side.manager, entry);
    }
  }
  // Rounded, so a manager who broke even isn't a hair below zero (and shown in red).
  return [...byManager.entries()]
    .map(([manager, v]) => ({ manager, ...v, net: Math.round(v.net * 100) / 100 }))
    .sort((x, y) => y.net - x.net);
}

/** Every trade's "if it never happened", by trade id. */
const whatIfs = new Map(
  trades.map((t) => [t.id, whatIf(t, trades, weeklyData, history.games, Number(t.date.slice(0, 4)))] as const),
);

/** "Nov 24" */
const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** A link to one trade's card further down the page. */
const tradeHref = (t: Trade) => permalinkHash("trades", t.id);

/**
 * Every trade at the top of the page, newest first: who, when, who's ahead on points, and whether it
 * was worth it for each side. Each one jumps to its full write-up.
 */
function TradeList({ list }: { list: Trade[] }) {
  return (
    <Card variant="outlined" id="all-trades" sx={{ p: { xs: 2.5, md: 3 } }}>
      <Stack direction="row" sx={{ alignItems: "center", mb: 0.5 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
          All {list.length} trades this season
        </Typography>
        <Permalink tab="trades" anchor="all-trades" label="the list of trades" />
      </Stack>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
        Newest first. &quot;Worth it&quot; is whether it won him games, from If this trade never happened. Tap one for
        the full write-up.
      </Typography>
      <Box component="ol" aria-label="All trades" sx={{ listStyle: "none", p: 0, m: 0 }}>
        {list.map((t) => {
          const [a, b] = t.sides;
          const [ta, tb] = [sideTotal(a), sideTotal(b)];
          const ahead = ta === tb ? null : ta > tb ? a : b;
          const sides = whatIfs.get(t.id);
          return (
            <Box
              component="li"
              key={t.id}
              sx={{ borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 } }}
            >
              <Link
                href={tradeHref(t)}
                underline="none"
                color="inherit"
                sx={{ display: "block", py: 1.25, "&:hover .trade-name": { textDecoration: "underline" } }}
              >
                <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "baseline" }}>
                  <Typography className="trade-name" sx={{ fontWeight: 600, color: "primary.main" }}>
                    {a.manager} ↔ {b.manager}
                  </Typography>
                  <Typography variant="caption" color="textSecondary" sx={{ whiteSpace: "nowrap" }}>
                    {shortDate(t.date)}
                  </Typography>
                </Stack>
                <Typography variant="body2" color="textSecondary">
                  {ahead
                    ? `${ahead.manager} ahead on points, ${formatPoints(Math.max(ta, tb))} to ${formatPoints(Math.min(ta, tb))}`
                    : "Even on points"}
                </Typography>
                {sides && (
                  <Typography variant="body2">
                    {sides.map((s, i) => {
                      const v = verdictOf(s);
                      return (
                        <Box component="span" key={s.manager}>
                          {i > 0 && " · "}
                          {s.manager}:{" "}
                          <Box component="span" sx={{ color: toneColor[v.tone], fontWeight: 600 }}>
                            {v.short}
                          </Box>
                        </Box>
                      );
                    })}
                  </Typography>
                )}
              </Link>
            </Box>
          );
        })}
      </Box>
    </Card>
  );
}

function weeksLabel(weeks: number[]): string {
  return weeks.length === 1 ? `Week ${weeks[0]}` : `Weeks ${weeks[0]}–${weeks[weeks.length - 1]}`;
}

function recordLabel(trade: Trade, manager: string): string {
  const year = Number(trade.date.slice(0, 4));
  const r = recordSinceTrade(
    history.games,
    manager,
    year,
    // Regular season only: a postseason week never gets a result here, so it isn't "in progress".
    trade.weeksCounted.filter((w) => w <= REGULAR_SEASON_WEEKS),
  );
  const record = formatRecord(r);
  const pending = r.pending.length ? `${weeksLabel(r.pending)} in progress` : null;
  if (!record) return `Record since trade: ${pending ?? "no games yet"}`;
  return `Record since trade: ${record}${pending ? ` · ${pending}` : ""}`;
}

function SideColumn({ side, winning, record }: { side: TradeSide; winning: boolean; record: string }) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2,
        border: 1,
        borderColor: winning ? "primary.main" : "divider",
      }}
    >
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "baseline", mb: 1.5 }}>
        <Typography sx={{ fontWeight: 700 }}>{side.manager} got</Typography>
        <Typography
          variant="h6"
          component="p"
          data-testid="side-total"
          sx={{ fontWeight: winning ? 700 : 400, fontVariantNumeric: "tabular-nums" }}
        >
          {formatPoints(sideTotal(side))}
        </Typography>
      </Stack>
      <Typography
        variant="caption"
        color="textSecondary"
        component="p"
        data-testid="side-record"
        sx={{ mt: -1, mb: 1.5 }}
      >
        {record}
      </Typography>
      <Stack spacing={1.25}>
        {side.received.map((player) => (
          <Stack key={player.name} direction="row" spacing={2} sx={{ justifyContent: "space-between" }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {player.name}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {player.position}
                {player.note && ` · ${player.note}`}
              </Typography>
            </Box>
            <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              {formatPoints(playerTotal(player))}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

function TradeCard({ trade }: { trade: Trade }) {
  const [a, b] = trade.sides;
  return (
    <Card variant="outlined" component="article" id={trade.id} sx={{ p: { xs: 2.5, md: 3 } }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
          <Chip
            size="small"
            variant="outlined"
            color={trade.verdict ? "primary" : "default"}
            label={trade.verdict ? `${trade.verdict} winning` : "Too close to call"}
          />
          <Typography variant="caption" color="textSecondary">
            Traded {formatDate(trade.date)} · points counted {weeksLabel(trade.weeksCounted)}
          </Typography>
          <Permalink tab="trades" anchor={trade.id} label={`${a.manager} and ${b.manager} trade`} />
        </Stack>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
          {a.manager} ↔ {b.manager}: {trade.headline}
        </Typography>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          <SideColumn side={a} winning={trade.verdict === a.manager} record={recordLabel(trade, a.manager)} />
          <SideColumn side={b} winning={trade.verdict === b.manager} record={recordLabel(trade, b.manager)} />
        </Box>
        {trade.writeUp.map((p, i) => (
          <Typography key={i} sx={{ lineHeight: 1.7 }}>
            {p}
          </Typography>
        ))}
        {whatIfs.get(trade.id) && <TradeWhatIf sides={whatIfs.get(trade.id)!} fromWeek={trade.weeksCounted[0]} />}
      </Stack>
    </Card>
  );
}

export default function Trades() {
  const ledger = tradeLedger(trades, whatIfs);
  return (
    <Box component="section" id="trades" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ justifyContent: "space-between", alignItems: { sm: "baseline" }, mb: 1 }}
        >
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            Track Trades
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Updated {TRADES_UPDATED}
          </Typography>
        </Stack>
        <Typography color="textSecondary" sx={{ mb: 3 }}>
          Every trade this season, scored by the fantasy points each side&apos;s players have put up since the deal.
          Byes and games not yet played count as zero. Week 17&apos;s games just for fun don&apos;t count, so a trade
          with Isaiah, Raymond, lanny or Jonathan in it ends at Week 16 for both sides. Under each one: if it never
          happened, each team&apos;s lineup rebuilt week by week without it. The players he gave up are back and start
          where Yahoo projected them higher; everything else he did stays. That shows whether it won or cost him games,
          and what it did to his record and seed.
        </Typography>

        {trades.length === 0 ? (
          <Typography color="textSecondary">No trades yet this season.</Typography>
        ) : (
          <Stack spacing={3}>
            <TradeList list={trades} />
            <Card variant="outlined" id="trade-leaderboard" sx={{ p: { xs: 2.5, md: 3 } }}>
              <Stack direction="row" sx={{ alignItems: "center", mb: 0.5 }}>
                <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                  Trade leaderboard
                </Typography>
                <Permalink tab="trades" anchor="trade-leaderboard" label="the trade leaderboard" />
              </Stack>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                Net points across all of a manager&apos;s trades: points received minus points given up. Under it, the
                regular-season games his trades won him minus the ones they cost him.
              </Typography>
              <Box component="ol" aria-label="Trade leaderboard" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {ledger.map((row) => (
                  <Box
                    component="li"
                    key={row.manager}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      py: 1,
                      borderBottom: 1,
                      borderColor: "divider",
                      "&:last-of-type": { borderBottom: 0 },
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography>
                        {row.manager}{" "}
                        <Typography component="span" variant="body2" color="textSecondary">
                          · {row.trades} {row.trades === 1 ? "trade" : "trades"}
                        </Typography>
                      </Typography>
                      <Typography variant="caption" component="p" color="textSecondary">
                        {trades
                          .filter((t) => t.sides.some((s) => s.manager === row.manager))
                          .map((t, i) => {
                            const other = t.sides.find((s) => s.manager !== row.manager)!.manager;
                            return (
                              <Box component="span" key={t.id}>
                                {i > 0 && " · "}
                                <Link href={tradeHref(t)} data-testid="ledger-trade">
                                  with {other}, {shortDate(t.date)}
                                </Link>
                              </Box>
                            );
                          })}
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: "right" }}>
                      <Typography
                        sx={{
                          fontVariantNumeric: "tabular-nums",
                          fontWeight: 600,
                          color: row.net > 0 ? "success.main" : row.net < 0 ? "error.main" : "text.secondary",
                        }}
                      >
                        {row.net > 0 ? "+" : ""}
                        {formatPoints(row.net)}
                      </Typography>
                      {row.wins !== undefined && (
                        <Typography
                          variant="caption"
                          component="p"
                          data-testid="ledger-wins"
                          sx={{
                            fontVariantNumeric: "tabular-nums",
                            color: row.wins > 0 ? "success.main" : row.wins < 0 ? "error.main" : "text.secondary",
                          }}
                        >
                          {row.wins === 0
                            ? "No net wins"
                            : `${row.wins > 0 ? "+" : "−"}${Math.abs(row.wins)} ${Math.abs(row.wins) === 1 ? "win" : "wins"}`}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            </Card>
            <ArticleCard article={tradeHistory} featured={false} tab="trades" />
            {trades.map((trade) => (
              <TradeCard key={trade.id} trade={trade} />
            ))}
          </Stack>
        )}
      </Container>
    </Box>
  );
}
