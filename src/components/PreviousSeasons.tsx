"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { history } from "@/content/history";
import { seasonRecaps } from "@/content/previousSeasons";
import type { GameType } from "@/lib/history/types";
import {
  bigWeeks,
  finalStandings,
  isStarter,
  rosteredPoints,
  topStarters,
  weekGames,
  type WeekGames,
} from "@/lib/seasons/seasons";
import type { SeasonData, SeasonMove, SeasonPlayer, SeasonTeam } from "@/lib/seasons/types";
import ManagerAvatar from "./ManagerAvatar";
import { PlayersPanel, RecordsPanel, ScoreGrid, StatsPanel } from "./SeasonStats";
import { Headshot, OpenRow, SeasonCard } from "./SeasonParts";
import { ArticleCard } from "./News";

// League → Previous Seasons: a recap of each finished season, then everything from its Yahoo league: the
// final standings, the best players, every week's lineups, the draft and the trades.

const YEARS = seasonRecaps.map((s) => s.year);
const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const cache = new Map<number, Promise<SeasonData>>();
function loadSeason(year: number): Promise<SeasonData> {
  const hit = cache.get(year);
  if (hit) return hit;
  const load = fetch(`/seasons/${year}.json`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<SeasonData>;
  });
  cache.set(year, load);
  // A failed load isn't kept, so opening the season again asks again.
  load.catch(() => cache.delete(year));
  return load;
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readHash = () => window.location.hash;

const table = {
  width: "100%",
  borderCollapse: "collapse",
  fontVariantNumeric: "tabular-nums",
  "& th, & td": { py: 0.75, px: 1, borderBottom: 1, borderColor: "divider", textAlign: "right", whiteSpace: "nowrap" },
  "& th": { fontSize: "0.8125rem", fontWeight: 600, color: "text.secondary" },
  "& th:nth-of-type(-n+2), & td:nth-of-type(-n+2)": { textAlign: "left" },
  "& tbody tr:last-of-type td": { borderBottom: 0 },
} as const;

/** Six columns on a phone's screen without scrolling. */
const tight = {
  fontSize: { xs: "0.8125rem", sm: "1rem" },
  "& th": { fontSize: { xs: "0.75rem", sm: "0.8125rem" }, fontWeight: 600, color: "text.secondary" },
  "& th, & td": { ...table["& th, & td"], px: { xs: 0.5, sm: 1 } },
} as const;

function Standings({ data }: { data: SeasonData }) {
  const rows = finalStandings(history, data);
  const most = Math.max(...rows.map((r) => r.total));
  return (
    <SeasonCard
      title="Final standings"
      blurb="Record and points are the regular season. Total counts every week through Week 17, byes included: the Most Points race."
    >
      <Box sx={{ overflowX: "auto" }}>
        <Box component="table" aria-label={`${data.year} final standings`} sx={{ ...table, ...tight }}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Manager</th>
              <th scope="col">Record</th>
              <th scope="col">Points</th>
              <th scope="col">Total</th>
              <th scope="col">Pickups</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.manager}>
                <td>{r.place}</td>
                <td>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Box sx={{ display: { xs: "none", sm: "block" } }}>
                      <ManagerAvatar name={r.manager} size={24} />
                    </Box>
                    <span>
                      {r.manager}
                      {r.place === 1 && " 🏆"}
                      {r.place === rows.length && " 🚽"}
                    </span>
                  </Stack>
                </td>
                <td>{r.record}</td>
                <td>{fmt(r.regular)}</td>
                <Box component="td" sx={{ fontWeight: r.total === most ? 700 : undefined }}>
                  {fmt(r.total)}
                </Box>
                <td>{r.moves}</td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </SeasonCard>
  );
}

function PersonRow({ data, id, detail, points }: { data: SeasonData; id: string; detail: string; points: number }) {
  const [name, position] = data.players[id];
  return (
    <Stack
      component="li"
      direction="row"
      spacing={1.25}
      sx={{ alignItems: "center", py: 0.75, borderBottom: 1, borderColor: "divider", "&:last-of-type": { border: 0 } }}
    >
      <Headshot data={data} id={id} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, fontSize: "0.9rem" }}>
          {name}{" "}
          <Typography component="span" variant="caption" color="textSecondary">
            {position}
          </Typography>
        </Typography>
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.35 }}>
          {detail}
        </Typography>
      </Box>
      <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(points)}</Typography>
    </Stack>
  );
}

const list = { listStyle: "none", p: 0, m: 0 } as const;

function Stars({ data }: { data: SeasonData }) {
  const { starters, weeks } = useMemo(
    () => ({ starters: topStarters(data).slice(0, 10), weeks: bigWeeks(data).slice(0, 10) }),
    [data],
  );
  return (
    <Box
      sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}
    >
      <SeasonCard title="Best players" blurb="Points in a manager's starting lineup, all season.">
        <Box component="ul" sx={list}>
          {starters.map((p) => (
            <PersonRow
              key={`${p.id}-${p.manager}`}
              data={data}
              id={p.id}
              detail={`${p.manager} · ${p.starts} starts`}
              points={p.points}
            />
          ))}
        </Box>
      </SeasonCard>
      <SeasonCard title="Biggest weeks" blurb="The best single games by anyone on a roster.">
        <Box component="ul" sx={list}>
          {weeks.map((w) => (
            <PersonRow
              key={`${w.player[0]}-${w.week}`}
              data={data}
              id={w.player[0]}
              detail={`Week ${w.week} · ${w.manager}${isStarter(w.player) ? "" : ", on the bench"} · ${w.player[5]}`}
              points={w.player[2]}
            />
          ))}
        </Box>
      </SeasonCard>
    </Box>
  );
}

function Lineup({ data, team }: { data: SeasonData; team: SeasonTeam }) {
  const row = (p: SeasonPlayer) => {
    const [name, position] = data.players[p[0]];
    return (
      <Stack
        key={p[0]}
        component="li"
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", py: 0.5, opacity: isStarter(p) ? 1 : 0.75 }}
      >
        <Typography variant="caption" color="textSecondary" sx={{ width: 34, flexShrink: 0, fontWeight: 700 }}>
          {p[1]}
        </Typography>
        <Headshot data={data} id={p[0]} size={26} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: "0.85rem", fontWeight: isStarter(p) ? 600 : 400, lineHeight: 1.3 }}>
            {name}{" "}
            <Typography component="span" variant="caption" color="textSecondary">
              {position === "DEF" ? position : `${position} · ${p[4]}`}
            </Typography>
          </Typography>
          {p[5] && (
            <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.3 }}>
              {p[5]}
            </Typography>
          )}
        </Box>
        <Typography sx={{ fontSize: "0.85rem", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
          {fmt(p[2])}
        </Typography>
      </Stack>
    );
  };
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", borderBottom: 1, borderColor: "divider", pb: 0.5 }}>
        <Typography sx={{ fontWeight: 700 }}>{team.manager}</Typography>
        <Typography sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmt(team.points)}</Typography>
      </Stack>
      <Box component="ul" aria-label={`${team.manager}'s lineup`} sx={list}>
        {team.players.filter(isStarter).map(row)}
      </Box>
      <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 700, display: "block", mt: 0.5 }}>
        Bench
      </Typography>
      <Box component="ul" aria-label={`${team.manager}'s bench`} sx={list}>
        {team.players.filter((p) => !isStarter(p)).map(row)}
      </Box>
    </Box>
  );
}

/** What a postseason game was for, from where its two teams finished. */
function gameLabel(type: GameType, lastWeek: boolean, finish: readonly string[], managers: string[]): string | null {
  if (type === "regular") return null;
  const both = (places: readonly string[]) => managers.every((m) => places.includes(m));
  if (lastWeek && both(finish.slice(0, 2))) return "Championship";
  if (lastWeek && both(finish.slice(2, 4))) return "3rd place";
  if (lastWeek && both(finish.slice(-2))) return "Toilet Bowl";
  return type === "playoff" ? "Playoffs" : "Consolation";
}

function Weeks({ data }: { data: SeasonData }) {
  const last = data.weeks[data.weeks.length - 1].week;
  const [week, setWeek] = useState(last);
  const { games, idle }: WeekGames = useMemo(() => weekGames(history, data, week), [data, week]);
  const finish = history.seasons.find((s) => s.year === data.year)?.finish ?? [];
  const side = (t: SeasonTeam, won: boolean) => (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <ManagerAvatar name={t.manager} size={22} />
      <Typography sx={{ flex: 1, fontWeight: won ? 700 : 400 }}>{t.manager}</Typography>
      <Typography sx={{ fontWeight: won ? 700 : 400, fontVariantNumeric: "tabular-nums" }}>{fmt(t.points)}</Typography>
    </Stack>
  );
  return (
    <SeasonCard
      title="Every week, every lineup"
      blurb="Pick a week, then open a game to see who everyone started and sat."
    >
      <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a week" sx={{ flexWrap: "wrap", mb: 1 }}>
        {data.weeks.map((w) => (
          <Chip
            key={w.week}
            label={w.week}
            aria-label={`Week ${w.week}`}
            aria-pressed={w.week === week}
            size="small"
            color={w.week === week ? "primary" : "default"}
            variant={w.week === week ? "filled" : "outlined"}
            onClick={() => setWeek(w.week)}
          />
        ))}
      </Stack>
      {games.map(({ type, teams: [a, b] }) => {
        const label = gameLabel(type, week === last, finish, [a.manager, b.manager]);
        return (
          <OpenRow
            key={`${week}-${a.manager}`}
            label={`Week ${week}: ${a.manager} ${fmt(a.points)}, ${b.manager} ${fmt(b.points)}`}
            header={
              <Stack spacing={0.5}>
                {label && (
                  <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 700 }}>
                    {label}
                  </Typography>
                )}
                {side(a, true)}
                {side(b, false)}
              </Stack>
            }
          >
            <Box
              sx={{
                display: "grid",
                gap: 3,
                gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
              }}
            >
              <Lineup data={data} team={a} />
              <Lineup data={data} team={b} />
            </Box>
          </OpenRow>
        );
      })}
      {idle.map((t) => (
        <OpenRow
          key={`${week}-${t.manager}`}
          label={`Week ${week}: ${t.manager} ${fmt(t.points)}, no game`}
          header={
            <Stack spacing={0.5}>
              <Typography variant="caption" color="textSecondary" sx={{ fontWeight: 700 }}>
                No game
              </Typography>
              {side(t, false)}
            </Stack>
          }
        >
          <Lineup data={data} team={t} />
        </OpenRow>
      ))}
    </SeasonCard>
  );
}

function Draft({ data }: { data: SeasonData }) {
  const [round, setRound] = useState(1);
  const points = useMemo(() => rosteredPoints(data), [data]);
  const rounds = [...new Set(data.draft.map((d) => d[0]))];
  return (
    <SeasonCard title="The draft" blurb="Points are what he scored that season while on anyone's roster.">
      <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a round" sx={{ flexWrap: "wrap", mb: 1 }}>
        {rounds.map((r) => (
          <Chip
            key={r}
            label={r}
            aria-label={`Round ${r}`}
            aria-pressed={r === round}
            size="small"
            color={r === round ? "primary" : "default"}
            variant={r === round ? "filled" : "outlined"}
            onClick={() => setRound(r)}
          />
        ))}
      </Stack>
      <Box
        component="table"
        aria-label={`Round ${round} of the ${data.year} draft`}
        sx={{ ...table, "& td": { whiteSpace: "normal" } }}
      >
        <thead>
          <tr>
            <th scope="col">Pick</th>
            <th scope="col">Player</th>
            <th scope="col">Manager</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {data.draft
            .filter((d) => d[0] === round)
            .map(([, pick, player, manager]) => (
              <tr key={pick}>
                <td>{pick}</td>
                <td>{player}</td>
                <td>{manager}</td>
                <td>{fmt(points.get(player) ?? 0)}</td>
              </tr>
            ))}
        </tbody>
      </Box>
    </SeasonCard>
  );
}

const howText = (how: SeasonMove[3]) =>
  typeof how === "number" ? `$${how} waiver claim` : how === "W" ? "waiver claim" : "free agent";

function Pickups({ data }: { data: SeasonData }) {
  const managers = history.seasons.find((s) => s.year === data.year)?.finish ?? [];
  const [who, setWho] = useState(managers[0]);
  const moves = data.log.filter((m) => m[1] === who);
  return (
    <SeasonCard title="Pickups and drops" blurb="Every waiver claim, free agent, and drop, newest first.">
      <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a manager" sx={{ flexWrap: "wrap", mb: 1 }}>
        {managers.map((m) => (
          <Chip
            key={m}
            label={m}
            aria-pressed={m === who}
            size="small"
            color={m === who ? "primary" : "default"}
            variant={m === who ? "filled" : "outlined"}
            onClick={() => setWho(m)}
          />
        ))}
      </Stack>
      <Box component="ul" aria-label={`${who}'s pickups and drops`} sx={{ ...list, maxHeight: 420, overflowY: "auto" }}>
        {moves.map(([date, , added, how, dropped], i) => (
          <Stack
            component="li"
            key={i}
            direction="row"
            spacing={1.5}
            sx={{ py: 0.75, borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 } }}
          >
            <Typography variant="caption" color="textSecondary" sx={{ width: 46, flexShrink: 0, pt: 0.25 }}>
              {date}
            </Typography>
            <Box sx={{ minWidth: 0 }}>
              {added && (
                <Typography variant="body2">
                  Added <strong>{added}</strong>{" "}
                  <Typography component="span" variant="caption" color="textSecondary">
                    {howText(how)}
                  </Typography>
                </Typography>
              )}
              {dropped && (
                <Typography variant="body2" color="textSecondary">
                  Dropped {dropped}
                </Typography>
              )}
            </Box>
          </Stack>
        ))}
        {moves.length === 0 && <Typography variant="body2">No moves all season.</Typography>}
      </Box>
    </SeasonCard>
  );
}

function TradeList({ data }: { data: SeasonData }) {
  if (data.trades.length === 0) return null;
  return (
    <SeasonCard title="Trades">
      <Box component="ul" sx={list}>
        {data.trades.map((t, i) => (
          <Box
            component="li"
            key={i}
            sx={{ py: 1, borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 } }}
          >
            <Typography variant="caption" color="textSecondary">
              {t.date}, {data.year}
            </Typography>
            {t.sides.map((s, j) => (
              <Typography key={j} variant="body2">
                <strong>{s.manager}</strong> got {s.players.join(", ")}
              </Typography>
            ))}
          </Box>
        ))}
      </Box>
    </SeasonCard>
  );
}

const SECTIONS = ["Recap", "Standings", "Stats", "Records", "Players", "Weeks", "Draft", "Moves"] as const;
type Section = (typeof SECTIONS)[number];
/** Every season at once. */
const ALL_TIME = "All-time";
const ALL_TIME_SECTIONS: readonly Section[] = ["Stats", "Records", "Players"];

/** A section of one season, or of all of them. */
function Details({ years, section }: { years: readonly number[]; section: Section }) {
  const [seasons, setSeasons] = useState<SeasonData[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    Promise.all(years.map(loadSeason)).then(
      (d) => !gone && setSeasons(d),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [years]);
  if (failed)
    return <Typography color="textSecondary">This didn&apos;t load. Open the page again to retry.</Typography>;
  if (!seasons) return <LinearProgress aria-label="Loading the season" />;
  const data = seasons[0];
  if (section === "Stats")
    return (
      <>
        <StatsPanel seasons={seasons} />
        {seasons.length === 1 && <ScoreGrid data={data} />}
      </>
    );
  if (section === "Records") return <RecordsPanel seasons={seasons} />;
  if (section === "Players")
    return (
      <>
        {seasons.length === 1 && <Stars data={data} />}
        <PlayersPanel seasons={seasons} />
      </>
    );
  if (section === "Standings") return <Standings data={data} />;
  if (section === "Weeks") return <Weeks data={data} />;
  if (section === "Draft") return <Draft data={data} />;
  return (
    <>
      <TradeList data={data} />
      <Pickups data={data} />
    </>
  );
}

const ONE_YEAR = new Map(YEARS.map((y) => [y, [y]]));

export default function PreviousSeasons() {
  // A link to a season ("#seasons/season-2024") opens its recap; picking another one holds until the next link.
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const [picked, setPicked] = useState<{ hash: string; year: number | typeof ALL_TIME; section: Section } | null>(null);
  const linked = Number(/^#seasons\/season-(\d{4})$/.exec(hash)?.[1]);
  const now = picked?.hash === hash ? picked : null;
  const year = now?.year ?? (YEARS.includes(linked) ? linked : YEARS[0]);
  const sections = year === ALL_TIME ? ALL_TIME_SECTIONS : SECTIONS;
  const section = now && sections.includes(now.section) ? now.section : sections[0];
  const recap = seasonRecaps.find((s) => s.year === year)?.recap;
  const pick = (next: { year?: number | typeof ALL_TIME; section?: Section }) =>
    setPicked({ hash, year: next.year ?? year, section: next.section ?? section });
  return (
    <Box component="section" id="seasons" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, mb: 2 }}>
          Previous Seasons
        </Typography>
        <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a season" sx={{ flexWrap: "wrap", mb: 1 }}>
          {[...YEARS, ALL_TIME as typeof ALL_TIME].map((y) => (
            <Chip
              key={y}
              label={y}
              aria-pressed={y === year}
              color={y === year ? "primary" : "default"}
              variant={y === year ? "filled" : "outlined"}
              onClick={() => pick({ year: y })}
            />
          ))}
        </Stack>
        <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a section" sx={{ flexWrap: "wrap", mb: 2 }}>
          {sections.map((x) => (
            <Chip
              key={x}
              label={x}
              size="small"
              aria-pressed={x === section}
              color={x === section ? "primary" : "default"}
              variant={x === section ? "filled" : "outlined"}
              onClick={() => pick({ section: x })}
            />
          ))}
        </Stack>
        <Stack spacing={2}>
          {section === "Recap" && recap ? (
            <ArticleCard key={year} article={recap} featured tab="seasons" />
          ) : (
            <Details key={year} years={year === ALL_TIME ? YEARS : ONE_YEAR.get(year as number)!} section={section} />
          )}
        </Stack>
      </Container>
    </Box>
  );
}
