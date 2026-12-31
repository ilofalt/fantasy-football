"use client";

import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { history } from "@/content/history";
import { managerStats, playerLogs, POSITIONS, recordLists } from "@/lib/seasons/stats";
import type { SeasonData } from "@/lib/seasons/types";
import ManagerAvatar from "./ManagerAvatar";
import { Headshot, OpenRow, SeasonCard } from "./SeasonParts";

// Previous Seasons' Stats, Records and Players, for one season or all of them.

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const place = (n: number) => {
  const tens = n % 100;
  return `${n}${tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
};
const list = { listStyle: "none", p: 0, m: 0 } as const;
const line = {
  alignItems: "center",
  py: 0.75,
  borderBottom: 1,
  borderColor: "divider",
  "&:last-of-type": { borderBottom: 0 },
} as const;
const number = { fontWeight: 700, fontVariantNumeric: "tabular-nums", textAlign: "right" } as const;

function Picker({
  label,
  value,
  onChange,
  groups,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  groups: { name: string; options: { id: string; label: string }[] }[];
}) {
  return (
    <TextField
      select
      fullWidth
      size="small"
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      sx={{ my: 1 }}
    >
      {groups.map((g) => (
        <optgroup key={g.name} label={g.name}>
          {g.options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </optgroup>
      ))}
    </TextField>
  );
}

function grouped<T extends { id: string; group: string; label: string }>(items: T[]) {
  return [...new Set(items.map((i) => i.group))].map((name) => ({
    name,
    options: items.filter((i) => i.group === name),
  }));
}

export function StatsPanel({ seasons }: { seasons: SeasonData[] }) {
  const stats = useMemo(() => managerStats(history, seasons), [seasons]);
  const managers = useMemo(() => stats[0].rows.map((r) => r.manager), [stats]);
  const [statId, setStatId] = useState(stats[1].id);
  const [manager, setManager] = useState(managers[0]);
  const stat = stats.find((s) => s.id === statId)!;
  const note = seasons.length > 1 ? " Totals add up his seasons, so more years means bigger numbers." : "";
  return (
    <>
      <SeasonCard title="Every manager, by stat" blurb={`Regular season unless it says otherwise.${note}`}>
        <Picker label="Stat" value={statId} onChange={setStatId} groups={grouped(stats)} />
        <Typography variant="body2" color="textSecondary" sx={{ mb: 0.5 }}>
          {stat.about}
        </Typography>
        <Box component="ol" aria-label={stat.label} sx={list}>
          {stat.rows.map((r, i) => (
            <Stack component="li" key={r.manager} direction="row" spacing={1.25} sx={line}>
              <Typography variant="caption" color="textSecondary" sx={{ width: 18, textAlign: "right" }}>
                {i + 1}
              </Typography>
              <ManagerAvatar name={r.manager} size={26} />
              <Typography sx={{ flex: 1 }}>{r.manager}</Typography>
              <Typography sx={number}>{r.text}</Typography>
            </Stack>
          ))}
        </Box>
      </SeasonCard>
      <SeasonCard title="Every stat, by manager" blurb="Where he ranked in each one.">
        <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a manager" sx={{ flexWrap: "wrap", my: 1 }}>
          {managers.map((m) => (
            <Chip
              key={m}
              label={m}
              size="small"
              aria-pressed={m === manager}
              color={m === manager ? "primary" : "default"}
              variant={m === manager ? "filled" : "outlined"}
              onClick={() => setManager(m)}
            />
          ))}
        </Stack>
        {grouped(stats).map((g) => (
          <Box key={g.name} sx={{ mt: 1.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {g.name}
            </Typography>
            <Box component="ul" aria-label={`${manager}: ${g.name}`} sx={list}>
              {g.options.map((s) => {
                const row = s.rows.find((r) => r.manager === manager)!;
                // Even on a tie, both get the better place.
                const rank = s.rows.findIndex((r) => r.value === row.value) + 1;
                return (
                  <Stack component="li" key={s.id} direction="row" spacing={1.25} sx={line}>
                    <Typography variant="body2" sx={{ flex: 1 }}>
                      {s.label}
                    </Typography>
                    <Typography variant="body2" sx={number}>
                      {row.text}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" sx={{ width: 30, textAlign: "right" }}>
                      {place(rank)}
                    </Typography>
                  </Stack>
                );
              })}
            </Box>
          </Box>
        ))}
      </SeasonCard>
    </>
  );
}

/** Everyone's score every week, the week's best in bold. */
export function ScoreGrid({ data }: { data: SeasonData }) {
  const managers = history.seasons.find((s) => s.year === data.year)?.finish ?? [];
  return (
    <SeasonCard
      title="Every score"
      blurb="The week's top score is in bold and its lowest is faded. Slide it sideways for more weeks."
    >
      <Box sx={{ overflowX: "auto" }}>
        <Box
          component="table"
          aria-label={`Every score of ${data.year}`}
          sx={{
            borderCollapse: "collapse",
            fontSize: "0.8125rem",
            fontVariantNumeric: "tabular-nums",
            "& th, & td": { py: 0.75, px: 1, borderBottom: 1, borderColor: "divider", textAlign: "right" },
            "& th:first-of-type": {
              position: "sticky",
              left: 0,
              textAlign: "left",
              bgcolor: "background.paper",
              zIndex: 1,
            },
          }}
        >
          <thead>
            <tr>
              <th scope="col">Week</th>
              {data.weeks.map((w) => (
                <th key={w.week} scope="col">
                  {w.week}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {managers.map((m) => (
              <tr key={m}>
                <th scope="row">{m}</th>
                {data.weeks.map((w) => {
                  const scores = w.teams.map((t) => t.points);
                  const points = w.teams.find((t) => t.manager === m)!.points;
                  return (
                    <Box
                      component="td"
                      key={w.week}
                      sx={{
                        fontWeight: points === Math.max(...scores) ? 800 : 400,
                        opacity: points === Math.min(...scores) ? 0.6 : 1,
                      }}
                    >
                      {fmt(points)}
                    </Box>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </SeasonCard>
  );
}

export function RecordsPanel({ seasons }: { seasons: SeasonData[] }) {
  const lists = useMemo(() => recordLists(history, seasons, 25), [seasons]);
  const [id, setId] = useState(lists[0].id);
  const [more, setMore] = useState(false);
  const record = lists.find((l) => l.id === id)!;
  const note =
    seasons.length > 1 ? " Scoring changed over the years, so points from different seasons aren't quite equal." : "";
  return (
    <SeasonCard title="Records" blurb={`Playoffs and Toilet Bowl included.${note}`}>
      <Picker
        label="Record"
        value={id}
        onChange={(next) => {
          setId(next);
          setMore(false);
        }}
        groups={grouped(lists)}
      />
      <Typography variant="body2" color="textSecondary" sx={{ mb: 0.5 }}>
        {record.about}
      </Typography>
      <Box component="ol" aria-label={record.label} sx={list}>
        {record.rows.slice(0, more ? 25 : 10).map((r, i) => (
          <Stack component="li" key={r.key} direction="row" spacing={1.25} sx={line}>
            <Typography variant="caption" color="textSecondary" sx={{ width: 18, textAlign: "right" }}>
              {i + 1}
            </Typography>
            {r.player ? (
              <Headshot data={seasons.find((s) => s.year === r.player!.year)!} id={r.player.id} size={30} />
            ) : (
              <ManagerAvatar name={r.title} size={30} />
            )}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600, fontSize: "0.9rem" }}>{r.title}</Typography>
              <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.35 }}>
                {r.detail}
              </Typography>
            </Box>
            <Typography sx={number}>{r.text}</Typography>
          </Stack>
        ))}
      </Box>
      {record.rows.length > 10 && (
        <Button size="small" onClick={() => setMore((m) => !m)} sx={{ mt: 1 }}>
          {more ? "Show 10" : `Show ${record.rows.length}`}
        </Button>
      )}
    </SeasonCard>
  );
}

const PAGE = 25;

/** Find any player and open his game log. */
export function PlayersPanel({ seasons }: { seasons: SeasonData[] }) {
  const logs = useMemo(() => playerLogs(seasons), [seasons]);
  const [search, setSearch] = useState("");
  const [position, setPosition] = useState<string>("All");
  const [shown, setShown] = useState(PAGE);
  const wanted = search.trim().toLowerCase();
  const found = logs.filter(
    (l) => (position === "All" || l.position === position) && (!wanted || l.name.toLowerCase().includes(wanted)),
  );
  const many = seasons.length > 1;
  return (
    <SeasonCard title="Every player" blurb="Everyone who was on a roster, by points. Open one for his game log.">
      <TextField
        fullWidth
        size="small"
        label="Find a player"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setShown(PAGE);
        }}
        sx={{ my: 1 }}
      />
      <Stack direction="row" spacing={0.75} useFlexGap aria-label="Choose a position" sx={{ flexWrap: "wrap", mb: 1 }}>
        {["All", ...POSITIONS].map((p) => (
          <Chip
            key={p}
            label={p}
            size="small"
            aria-pressed={p === position}
            color={p === position ? "primary" : "default"}
            variant={p === position ? "filled" : "outlined"}
            onClick={() => {
              setPosition(p);
              setShown(PAGE);
            }}
          />
        ))}
      </Stack>
      {found.slice(0, shown).map((l) => (
        <OpenRow
          key={l.key}
          label={`${l.name}${many ? `, ${l.year}` : ""}: ${fmt(l.points)} points`}
          header={
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
              <Headshot data={seasons.find((s) => s.year === l.year)!} id={l.id} size={30} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, fontSize: "0.9rem" }}>
                  {l.name}{" "}
                  <Typography component="span" variant="caption" color="textSecondary">
                    {l.position}
                    {many && ` · ${l.year}`}
                  </Typography>
                </Typography>
                <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.35 }}>
                  {[...new Set(l.weeks.map((w) => w.manager))].join(", ")} · {fmt(l.started)} as a starter
                </Typography>
              </Box>
              <Typography sx={number}>{fmt(l.points)}</Typography>
            </Stack>
          }
        >
          <Box component="ul" aria-label={`${l.name}'s game log`} sx={list}>
            {l.weeks.map((w) => (
              <Stack component="li" key={`${w.week}-${w.manager}`} direction="row" spacing={1.25} sx={line}>
                <Typography variant="caption" color="textSecondary" sx={{ width: 42, flexShrink: 0 }}>
                  Wk {w.week}
                </Typography>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2">
                    {w.manager}{" "}
                    <Typography component="span" variant="caption" color="textSecondary">
                      {w.player[1] === "BN" ? "bench" : w.player[1]}
                    </Typography>
                  </Typography>
                  {w.player[5] && (
                    <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.3 }}>
                      {w.player[5]}
                    </Typography>
                  )}
                </Box>
                <Typography variant="body2" sx={number}>
                  {fmt(w.player[2])}
                </Typography>
              </Stack>
            ))}
          </Box>
        </OpenRow>
      ))}
      {found.length === 0 && <Typography variant="body2">Nobody by that name was on a roster.</Typography>}
      {found.length > shown && (
        <Button size="small" onClick={() => setShown((n) => n + PAGE)} sx={{ mt: 1 }}>
          Show {Math.min(PAGE, found.length - shown)} more of {found.length - shown}
        </Button>
      )}
    </SeasonCard>
  );
}
