import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { PLAYOFF_TEAMS } from "@/lib/playoffs/seed";
import { formatPoints } from "@/lib/trades/score";
import type { WhatIfSide, WhatIfWeek } from "@/lib/trades/whatIf";

// "If this trade never happened", under each trade on Track Trades: what it did to each side's
// lineup, games, record and seed (src/lib/trades/whatIf.ts), and the week-by-week behind it.

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${formatPoints(Math.abs(n))}`;
const wins = (n: number) => {
  const v = Math.abs(n);
  return `${Number.isInteger(v) ? v : v.toFixed(1)} ${v === 1 ? "win" : "wins"}`;
};

/** Worth it or not, for one side: games first, then points. `short` is for the list of trades. */
export function verdictOf(s: WhatIfSide): { text: string; short: string; tone: "good" | "bad" | "even" } {
  if (s.winsGained > 0)
    return { text: `Worth it: ${wins(s.winsGained)} more`, short: `worth it, +${wins(s.winsGained)}`, tone: "good" };
  if (s.winsGained < 0)
    return {
      text: `Not worth it: cost him ${wins(s.winsGained)}`,
      short: `not worth it, −${wins(s.winsGained)}`,
      tone: "bad",
    };
  if (s.pointsGained >= 5)
    return { text: "Helped, but didn't change a game", short: "helped, no games changed", tone: "even" };
  if (s.pointsGained <= -5)
    return { text: "Hurt, but didn't change a game", short: "hurt, no games changed", tone: "even" };
  return { text: "Made no difference", short: "no difference", tone: "even" };
}

export const toneColor = { good: "success.main", bad: "error.main", even: "text.secondary" } as const;

function seedText(s: WhatIfSide): string {
  if (s.seed === s.seedWithout) return `${ordinal(s.seed)} either way`;
  const inOut = (seed: number) => (seed <= PLAYOFF_TEAMS ? "playoffs" : "Toilet Bowl");
  const crossed = inOut(s.seed) !== inOut(s.seedWithout);
  return `${ordinal(s.seed)} · ${ordinal(s.seedWithout)} without it${crossed ? ` (${inOut(s.seedWithout)})` : ""}`;
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

const score = (r: WhatIfWeek["result"], mine: number, theirs: number | null) =>
  theirs === null ? formatPoints(mine) : `${r} ${formatPoints(mine)}–${formatPoints(theirs)}`;

function WeekRow({ w }: { w: WhatIfWeek }) {
  // The trade decided this game: won it (green) or lost it (red).
  const flipped = w.resultWithout !== null && w.result !== w.resultWithout;
  const won = flipped && w.result === "W";
  const game = w.opponent ? `vs ${w.opponent}` : "no game";
  return (
    <Box
      component="li"
      sx={{
        py: 0.75,
        pl: 1,
        borderLeft: 3,
        borderColor: flipped ? (won ? "success.main" : "error.main") : "transparent",
      }}
    >
      <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between" }}>
        <Typography variant="body2" sx={{ fontWeight: flipped ? 700 : 500 }}>
          Week {w.week} {game}
          {w.postseason && w.opponent ? " (postseason)" : ""}
        </Typography>
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {score(w.result, w.actual, w.oppActual)}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" component="p">
        Without it: {score(w.resultWithout, w.without, w.oppWithout)}
        {w.postseason && w.opponent && w.resultWithout === null ? " (a different postseason game)" : ""}
        {w.changes.length ? ` · ${w.changes.join(", ")}` : " · same lineup"}
      </Typography>
    </Box>
  );
}

function SideView({ s }: { s: WhatIfSide }) {
  const verdict = verdictOf(s);
  const flips = s.weeks.filter((w) => w.resultWithout !== null && w.result !== w.resultWithout).length;
  return (
    <Box data-testid="what-if-side" sx={{ minWidth: 0 }}>
      <Typography sx={{ fontWeight: 700 }}>{s.manager}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, color: toneColor[verdict.tone], mb: 1 }}>
        {verdict.text}
      </Typography>
      <Box
        component="dl"
        sx={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          columnGap: 1.5,
          rowGap: 0.25,
          m: 0,
          "& dt": { color: "text.secondary", typography: "body2" },
          "& dd": { m: 0, typography: "body2", fontVariantNumeric: "tabular-nums" },
        }}
      >
        <dt>Lineup points</dt>
        <dd>
          <Box
            component="span"
            sx={{
              fontWeight: 600,
              color: toneColor[s.pointsGained > 0 ? "good" : s.pointsGained < 0 ? "bad" : "even"],
            }}
          >
            {signed(s.pointsGained)}
          </Box>
        </dd>
        <dt>Record</dt>
        <dd>
          {s.record === s.recordWithout ? `${s.record} either way` : `${s.record} · ${s.recordWithout} without it`}
        </dd>
        <dt>Seed</dt>
        <dd>{seedText(s)}</dd>
      </Box>
      {s.stopped && (
        <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.75 }}>
          {s.stopped}
        </Typography>
      )}
      <Box
        component="details"
        sx={{ mt: 1, "& summary": { cursor: "pointer", typography: "body2", color: "primary.main" } }}
      >
        <summary>Week by week{flips ? ` (${flips} ${flips === 1 ? "game" : "games"} decided)` : ""}</summary>
        <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 0.5 }}>
          {s.weeks.map((w) => (
            <WeekRow key={w.week} w={w} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}

export default function TradeWhatIf({ sides, fromWeek }: { sides: [WhatIfSide, WhatIfSide]; fromWeek: number }) {
  const first = Math.min(...sides.flatMap((s) => s.weeks.map((w) => w.week)));
  if (!Number.isFinite(first)) return null;
  return (
    <Box
      component="section"
      aria-label="If this trade never happened"
      sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 2, bgcolor: "action.hover" }}
    >
      <Typography variant="subtitle1" component="h4" sx={{ fontWeight: 700 }}>
        If this trade never happened
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Each week&apos;s lineup rebuilt without it, from Week {first}
        {first > fromWeek ? " (the first lineups on file)" : ""}. Lineup points count only starters, so they can differ
        from the totals above.
      </Typography>
      <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
        <SideView s={sides[0]} />
        <SideView s={sides[1]} />
      </Box>
    </Box>
  );
}
