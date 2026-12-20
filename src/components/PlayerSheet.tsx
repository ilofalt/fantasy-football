"use client";

import { useEffect, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import type { NewsItem, PoolPlayer, Profile } from "@/lib/beta/client";
import { playerKey, yahooTeam } from "@/lib/live/types";
import { refreshLive, useLivePoints } from "@/lib/live/liveStore";
import type { RosterPlayer } from "@/lib/matchups/types";
import LiveGameBox from "./LiveGameBox";
import PlayerStatTable from "./PlayerStatTable";
import ResponsiveDialog from "./ResponsiveDialog";
import MainCompare from "./MainCompare";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";

// The league site's player card: tap a player in a matchup to see his game this week live (points
// so far, box score, the stats that scored), his bio and news, his game log and his season stats.
// The same information as the beta's player card, without the beta's moves (add, drop, trade).
// Bio, stats and news come from ESPN through /api/players (public, no login needed).

let poolOnce: Promise<Map<string, string>> | null = null;
/** ESPN ids by player key, from the beta's player list (public/beta/players.json). */
function espnIds(): Promise<Map<string, string>> {
  poolOnce ??= fetch("/beta/players.json")
    .then((r) => (r.ok ? (r.json() as Promise<PoolPlayer[]>) : []))
    .then((list) => new Map(list.filter((p) => p.espn).map((p) => [p.id, p.espn!])))
    .catch(() => new Map());
  return poolOnce;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

const when = (s: string) => {
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
};

export default function PlayerSheet({ player, week, onClose }: { player: RosterPlayer | null; week: number; onClose: () => void }) {
  return (
    <ResponsiveDialog open={!!player} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="player-sheet-title">
      {player && <Sheet key={`${player.name}|${player.nflTeam}`} p={player} week={week} onClose={onClose} />}
    </ResponsiveDialog>
  );
}

function Sheet({ p, week, onClose }: { p: RosterPlayer; week: number; onClose: () => void }) {
  const [tab, setTab] = useState<"overview" | "log" | "stats">("overview");
  // Side by side with other players.
  const [comparing, setComparing] = useState(false);
  // The same live copy the matchup screen shows, refreshed as the card opens so both update together.
  const live = useLivePoints();
  // undefined while loading; null when there's no ESPN id or ESPN didn't answer.
  const [espn, setEspn] = useState<string | null | undefined>(p.position === "DEF" ? null : undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const team = yahooTeam(p.nflTeam.toUpperCase());

  useEffect(() => {
    refreshLive();
  }, []);

  useEffect(() => {
    if (p.position === "DEF") return;
    espnIds().then((ids) => setEspn(ids.get(playerKey(p.name, team)) ?? null));
  }, [p.name, p.position, team]);

  useEffect(() => {
    if (!espn) return;
    getJson<Profile>(`/api/players/${espn}`).then((r) => setProfile(r && !r.unavailable ? r : null));
    getJson<{ news?: NewsItem[] }>(`/api/players/${espn}/news`).then((r) => setNews(r?.news ?? []));
  }, [espn]);
  const shownProfile = espn === null ? null : profile;
  const shownNews = espn === null ? [] : news;

  const thisWeek = live && live.seasonType === 2 && live.week === week ? live : null;
  const entry = thisWeek ? (p.position === "DEF" ? thisWeek.defenses[team] : thisWeek.players[playerKey(p.name, team)]) : null;
  const versus = /(@|vs) (\S+)$/.exec(p.game ?? "")?.[0];

  return (
    <>
      <IconButton aria-label="Close player" onClick={onClose} size="small" sx={{ position: "absolute", top: 12, right: 12, zIndex: 1 }}>
        <CloseIcon fontSize="small" />
      </IconButton>
      <Stack direction="row" spacing={2} sx={{ px: 3, pt: 2.5, pr: 6, alignItems: "center" }}>
        <Avatar
          variant="rounded"
          src={p.imageUrl ?? undefined}
          alt=""
          slotProps={{ img: { style: { objectFit: p.position === "DEF" ? "contain" : "cover", objectPosition: "top" } } }}
          sx={{ width: 72, height: 72, bgcolor: "action.hover", color: "text.secondary", p: p.position === "DEF" ? 1 : 0 }}
        >
          {p.position}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography id="player-sheet-title" variant="h6" component="h2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {p.name}
          </Typography>
          <Typography color="text.secondary">
            {p.position} · {team}
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ mt: 0.5 }}>
            <Chip size="small" variant="outlined" label={p.slot === "BN" ? "Bench" : p.slot === "IR" ? "IR" : `Starting at ${p.slot === "W/R/T" ? "FLEX" : p.slot}`} />
            <Chip size="small" color="primary" variant="outlined" icon={<CompareArrowsIcon />} label="Compare" onClick={() => setComparing(true)} />
          </Stack>
        </Box>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ mt: 1.5, borderBottom: 1, borderColor: "divider" }}>
        <Tab value="overview" label="Overview" />
        <Tab value="log" label="Game log" disabled={p.position === "DEF"} />
        <Tab value="stats" label="Stats" disabled={p.position === "DEF"} />
      </Tabs>

      <DialogContent sx={{ minHeight: 220 }}>
        {tab === "overview" && (
          <Stack spacing={2}>
            <LiveGameBox game={thisWeek?.games[team] ?? null} entry={entry} opponent={thisWeek?.games[team] ? versus : p.game} />
            {p.position !== "DEF" &&
              (shownProfile === undefined ? (
                <CircularProgress size={24} />
              ) : shownProfile && shownProfile.bio.length > 0 ? (
                <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.5 }}>
                  {shownProfile.bio.map(([k, v]) => (
                    <Box key={k} sx={{ display: "contents" }}>
                      <Typography component="dt" variant="body2" color="text.secondary">
                        {k}
                      </Typography>
                      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                        {v}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  His bio isn&apos;t available right now.
                </Typography>
              ))}
            {p.position !== "DEF" && (
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                  News
                </Typography>
                {shownNews === null ? (
                  <CircularProgress size={20} />
                ) : shownNews.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No recent news.
                  </Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {shownNews.slice(0, 4).map((n, i) => (
                      <div key={`${n.published}-${i}`}>
                        <Typography sx={{ fontWeight: 700 }} variant="body2">
                          {n.headline}{" "}
                          <Typography component="span" variant="caption" color="text.secondary">
                            {when(n.published)}
                          </Typography>
                        </Typography>
                        {n.body && (
                          <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                            {n.body}
                          </Typography>
                        )}
                        {n.link && (
                          <Link href={n.link} target="_blank" rel="noopener noreferrer" variant="body2">
                            Read more
                          </Link>
                        )}
                      </div>
                    ))}
                  </Stack>
                )}
              </Box>
            )}
          </Stack>
        )}

        {tab !== "overview" && shownProfile === undefined && <CircularProgress size={24} />}
        {tab === "log" &&
          shownProfile !== undefined &&
          (shownProfile?.gamelog ? <PlayerStatTable t={shownProfile.gamelog} /> : <Typography color="text.secondary">No game log available right now.</Typography>)}
        {tab === "stats" &&
          shownProfile !== undefined &&
          (shownProfile && shownProfile.stats.length > 0 ? (
            shownProfile.stats.map((t) => <PlayerStatTable key={t.title} t={t} />)
          ) : (
            <Typography color="text.secondary">No season stats available right now.</Typography>
          ))}
      </DialogContent>
      {comparing && <MainCompare first={p} onClose={() => setComparing(false)} />}
    </>
  );
}
