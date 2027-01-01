"use client";

import { useMemo, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { dropAwards, worstDrops } from "@/content/cuts";
import { history } from "@/content/history";
import { pastRecords } from "@/content/pastRecords";
import { seasonRecaps } from "@/content/previousSeasons";
import { weeklyData } from "@/content/weekly";
import { SEASON } from "@/lib/season/config";
import { allTimeAwards, managerInsights, rivalryInsights, type Feat } from "@/lib/seasons/insights";
import { loadEverySeason, useEverySeason } from "@/lib/seasons/load";
import { chases, weeksAsSeason, type RecordHolder } from "@/lib/seasons/records";
import type { SeasonData } from "@/lib/seasons/types";
import { useOpenPastMatchup } from "./beta/Matchups";
import ManagerAvatar from "./ManagerAvatar";
import { ordinal } from "./MatchupDetail";
import { Headshot, SeasonCard } from "./SeasonParts";

// What every season's lineups add to the Managers, Rivalries, Superlatives and History Corner pages. The lineups
// load when one of these is on the screen, not with the app; a page is whole without them.

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const list = { listStyle: "none", p: 0, m: 0 } as const;
const line = { py: 0.75, borderBottom: 1, borderColor: "divider", "&:last-of-type": { border: 0 } } as const;

/** Its contents once the seasons are in: a bar until then, a line if they won't load. */
function Seasons({ children }: { children: (seasons: SeasonData[]) => ReactNode }) {
  const seasons = useEverySeason();
  if (seasons === "failed")
    return (
      <Typography variant="body2" color="textSecondary">
        This didn&apos;t load. Open the page again to retry.
      </Typography>
    );
  if (!seasons) return <LinearProgress aria-label="Loading every season" />;
  return <>{children(seasons)}</>;
}

/** `note` goes under his name instead of when he did it. */
function FeatRow({ seasons, feat, title, note }: { seasons: SeasonData[]; feat: Feat; title?: string; note?: string }) {
  const data = seasons.find((s) => s.year === feat.year)!;
  const [name, position] = data.players[feat.id];
  return (
    <Stack component="li" direction="row" spacing={1.25} sx={{ ...line, alignItems: "center" }}>
      <Headshot data={data} id={feat.id} size={36} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {title && (
          <Typography variant="caption" color="textSecondary" sx={{ display: "block", fontWeight: 600 }}>
            {title}
          </Typography>
        )}
        <Typography sx={{ fontWeight: 600, fontSize: "0.9rem", lineHeight: 1.3 }}>
          {name}{" "}
          <Typography component="span" variant="caption" color="textSecondary">
            {position}
          </Typography>
        </Typography>
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.35 }}>
          {note ?? (
            <>
              {!title && `${feat.manager} · `}
              {feat.week === null
                ? `${feat.year} · ${feat.starts} ${feat.starts === 1 ? "start" : "starts"}`
                : `Week ${feat.week}, ${feat.year}`}
              {feat.line && ` · ${feat.line}`}
            </>
          )}
        </Typography>
      </Box>
      <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(feat.points)}</Typography>
    </Stack>
  );
}

// --- Managers ------------------------------------------------------------------

/** Where leading isn't something to be proud of. */
const MOST = new Set(["left-on-bench", "thrown-away"]);

export function ManagerNumbers({ name }: { name: string }) {
  return (
    <SeasonCard title="By the numbers" blurb="Every regular-season lineup he's set since 2022, and his best players.">
      <Seasons>{(seasons) => <Numbers seasons={seasons} name={name} />}</Seasons>
    </SeasonCard>
  );
}

function Numbers({ seasons, name }: { seasons: SeasonData[]; name: string }) {
  const i = useMemo(() => managerInsights(history, seasons, name), [seasons, name]);
  const feats: [string, Feat | null][] = [
    ["Best season by a starter", i.bestSeason],
    ["Best week by a starter", i.bestWeek],
    ["Best pickup", i.bestPickup],
    ["Most points left on his bench", i.benched],
  ];
  return (
    <>
      <Box
        sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" }, mt: 0.5, mb: 1.5 }}
      >
        {i.stats.map((s) => (
          <Box key={s.id} sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.25, minWidth: 0 }}>
            <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 600, display: "block" }}>
              {s.label}
            </Typography>
            <Typography sx={{ fontWeight: 800, fontVariantNumeric: "tabular-nums", lineHeight: 1.4 }}>
              {s.text.replace(/^-/, "−")}
            </Typography>
            <Typography variant="caption" color="textSecondary">
              {MOST.has(s.id) ? `${s.rank === 1 ? "The" : ordinal(s.rank)} most` : ordinal(s.rank)} of {s.of}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box component="ul" aria-label={`${name}'s best players`} sx={list}>
        {feats.map(([title, f]) => f && <FeatRow key={title} seasons={seasons} feat={f} title={title} />)}
        <WorstDropRow seasons={seasons} name={name} />
      </Box>
    </>
  );
}

/** Who he dropped that went on to score the most (src/content/cuts.ts). */
function WorstDropRow({ seasons, name }: { seasons: SeasonData[]; name: string }) {
  const drop = worstDrops[name];
  const players = drop && seasons.find((s) => s.year === drop.year)?.players;
  const id = players && Object.keys(players).find((x) => players[x][0] === drop.player);
  if (!id) return null;
  return (
    <FeatRow
      seasons={seasons}
      feat={{ year: drop.year, week: null, manager: name, id, points: drop.points, starts: 0, line: "" }}
      title="Worst drop"
      note={`Dropped ${drop.date}, ${drop.year} · points after that`}
    />
  );
}

// --- Rivalries -----------------------------------------------------------------

export function RivalryNumbers({ a, b }: { a: string; b: string }) {
  return (
    <Box sx={{ mt: 3 }}>
      <Seasons>{(seasons) => <Rivalry seasons={seasons} a={a} b={b} />}</Seasons>
    </Box>
  );
}

function Rivalry({ seasons, a, b }: { seasons: SeasonData[]; a: string; b: string }) {
  const r = useMemo(() => rivalryInsights(history, seasons, a, b), [seasons, a, b]);
  const head = (text: string) => (
    <Typography variant="overline" color="textSecondary" component="h4" sx={{ fontWeight: 700, display: "block" }}>
      {text}
    </Typography>
  );
  return (
    <Stack spacing={2}>
      {r.performances.length > 0 && (
        <Box>
          {head("Best performances")}
          <Box component="ul" sx={list}>
            {r.performances.map((f) => (
              <FeatRow key={`${f.year}-${f.week}-${f.id}`} seasons={seasons} feat={f} />
            ))}
          </Box>
        </Box>
      )}
      {r.benched.length > 0 && (
        <Box>
          {head("Left on the bench")}
          <Box component="ul" sx={list}>
            {r.benched.map((f) => (
              <FeatRow key={`${f.year}-${f.week}-${f.id}`} seasons={seasons} feat={f} />
            ))}
          </Box>
        </Box>
      )}
      {r.flipped.length > 0 && (
        <Box>
          {head("Lost by the lineup")}
          <Box component="ul" sx={list}>
            {r.flipped.map((f) => (
              <Typography component="li" variant="body2" key={`${f.year}-${f.week}`} sx={line}>
                <strong>
                  {f.loser}, {f.year} Week {f.week}
                </strong>{" "}
                lost {f.lost}. His best lineup had {fmt(f.best)}.
              </Typography>
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

/** "2025 Wk 7", opening that game's lineups. */
export function MeetingLink({
  year,
  week,
  a,
  b,
  label,
}: {
  year: number;
  week: number;
  a: string;
  b: string;
  label: string | null;
}) {
  const open = useOpenPastMatchup();
  const [failed, setFailed] = useState(false);
  return (
    <Link
      component="button"
      type="button"
      underline="hover"
      aria-label={`${a} vs. ${b}, Week ${week}, ${year}: both lineups`}
      onClick={() =>
        loadEverySeason().then(
          (seasons) => {
            const data = seasons.find((s) => s.year === year && s.weeks.some((w) => w.week === week));
            if (data) open({ data, week, a, b, label });
            setFailed(!data);
          },
          () => setFailed(true),
        )
      }
      sx={{ font: "inherit", fontWeight: 600, textAlign: "left", verticalAlign: "baseline" }}
    >
      {year} Wk {week}
      {failed && " (no lineups)"}
    </Link>
  );
}

// --- Superlatives ----------------------------------------------------------------

export function AllTimeAwards() {
  return (
    <Box component="section" aria-labelledby="all-time-awards" sx={{ mt: 5 }}>
      <Typography id="all-time-awards" variant="h6" component="h3" sx={{ fontWeight: 700 }}>
        All-time awards
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        No voting here. The numbers since 2022 picked these.
      </Typography>
      <Seasons>{(seasons) => <Awards seasons={seasons} />}</Seasons>
    </Box>
  );
}

/** "A and B and C" as "A, B, and C". */
const names = (tied: string) => {
  const all = tied.split(" and ");
  return all.length < 3 ? tied : `${all.slice(0, -1).join(", ")}, and ${all.at(-1)}`;
};

function Awards({ seasons }: { seasons: SeasonData[] }) {
  const awards = useMemo(() => [...allTimeAwards(history, seasons), ...dropAwards], [seasons]);
  return (
    <Box
      sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" } }}
    >
      {awards.map((a) => (
        <Card key={a.id} variant="outlined" sx={{ p: 2 }}>
          <Typography sx={{ fontWeight: 700 }}>{a.title}</Typography>
          <Typography variant="caption" color="textSecondary" sx={{ display: "block", mb: 1 }}>
            {a.blurb}
          </Typography>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            {a.winner.split(" and ").map((m) => (
              <ManagerAvatar key={m} name={m} size={32} />
            ))}
            <Typography sx={{ fontWeight: 700 }}>🏆 {names(a.winner)}</Typography>
          </Stack>
          <Typography variant="body2" sx={{ mt: 0.75 }}>
            {a.detail}.
          </Typography>
          {a.runnerUp && (
            <Typography variant="caption" color="textSecondary">
              Next: {a.runnerUp.replace(" -", " −")}
            </Typography>
          )}
        </Card>
      ))}
    </Box>
  );
}

// --- History Corner ---------------------------------------------------------------

/** How far off a record is still worth watching. */
const REACH = { player: 60, team: 200 };

/** Past the championship the season's in the records itself, so there's nothing left to chase. */
const watching = !seasonRecaps.some((s) => s.year === SEASON);
const watchedThrough = Math.max(...weeklyData.map((w) => w.week));

/** This season's leaders against the season-long records: broken, or in reach. */
export function RecordWatch() {
  const rows = useMemo(
    () =>
      watching
        ? chases(pastRecords, weeksAsSeason(SEASON, weeklyData)).filter(
            (c) => c.needs <= (c.key === "team" ? REACH.team : REACH.player),
          )
        : [],
    [],
  );
  if (!rows.length) return null;
  const who = (h: RecordHolder) => (h.name === h.manager ? h.name : `${h.name} (${h.manager})`);
  return (
    <SeasonCard
      title="Record watch"
      blurb={`This season against every season's best, through Week ${watchedThrough}. The league site's notifications tell you when one falls.`}
    >
      <Box component="ul" sx={list}>
        {rows.map((c) => (
          <Stack component="li" key={c.key} direction="row" spacing={1.5} sx={{ ...line, alignItems: "center" }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="caption" color="textSecondary" sx={{ display: "block", fontWeight: 600 }}>
                {c.what} in a season
              </Typography>
              <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }}>
                {who(c.holder)}, {fmt(c.holder.points)}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {c.needs ? "Record" : "Was"}: {fmt(c.record.points)}, {who(c.record)}, {c.record.year}
              </Typography>
            </Box>
            <Typography
              variant="body2"
              sx={{ fontWeight: 700, textAlign: "right", color: c.needs ? "text.primary" : "success.main" }}
            >
              {c.needs ? `Needs ${fmt(c.needs)}` : "New record"}
            </Typography>
          </Stack>
        ))}
      </Box>
    </SeasonCard>
  );
}
