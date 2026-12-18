"use client";

import { useEffect, useMemo, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Matchup, MatchupStatus, Scoreboard, ScoreboardTeam } from "@/lib/scoreboard/types";
import {
  liveProjection,
  projectedWinner,
  winChance,
  winPct,
  type RosterBye,
  type RosterMatchup,
  type WeekMatchups,
} from "@/lib/matchups/types";
import { GAME_SD } from "@/content/odds";
import { teamImage } from "@/content/teamImages";
import { currentMatchups } from "@/content/matchups";
import { applyLivePoints, liveAppliesTo } from "@/lib/live/apply";
import type { LivePoints } from "@/lib/live/types";
import { parseHash } from "@/lib/permalink";
import { managerForTeamKey } from "@/content/managers";
import MatchupDetail from "./MatchupDetail";
import { useAuth } from "./AuthProvider";
import { useRecap } from "./WeeklyRecap";

export const SCOREBOARD_URL = "/data/scoreboard.json";
/** ESPN live points for every NFL player this week, written by the scoreboard Lambda every minute. */
export const LIVE_POINTS_URL = "/data/live-points.json";
const REFRESH_MS = 60_000;
const LEAGUE_URL = "https://football.fantasysports.yahoo.com/f1/55635";

// The logged-in manager's own matchup (or bye) opens once per page load, when
// they land on the site. Module-level so switching tabs and back doesn't reopen it.
let openedOwnMatchup = false;

const STATUS_CHIP: Record<MatchupStatus, { label: string; color: "error" | "default" }> = {
  live: { label: "Live", color: "error" },
  final: { label: "Final", color: "default" },
  upcoming: { label: "Upcoming", color: "default" },
};

/**
 * The name shown for a team: always the person's real name, never the Yahoo
 * team name. Yahoo's live data doesn't reliably include it, so it's looked up
 * from the team key.
 */
export function displayName(team: ScoreboardTeam): string {
  return managerForTeamKey(team.key) ?? team.manager ?? "Unknown manager";
}

function TeamRow({
  team,
  leading,
  upcoming,
  showProjection,
}: {
  team: ScoreboardTeam;
  leading: boolean;
  upcoming: boolean;
  showProjection: boolean;
}) {
  // Only actual points are shown; before kickoff there's nothing to show yet.
  const name = displayName(team);
  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <Avatar src={teamImage(name, team.logoUrl) ?? undefined} alt={name}>
        {name.charAt(0).toUpperCase()}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: leading ? 700 : 400 }}>
          {name}
        </Typography>
      </Box>
      <Box sx={{ textAlign: "right" }}>
        <Typography
          variant="h6"
          component="p"
          data-testid="team-points"
          sx={{ fontWeight: leading ? 700 : 400, fontVariantNumeric: "tabular-nums" }}
        >
          {upcoming ? "–" : team.points.toFixed(2)}
        </Typography>
        {showProjection && team.projectedPoints !== null && (
          <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums", display: "block" }}>
            Proj {team.projectedPoints.toFixed(2)}
            {team.winProbability !== null && ` · ${winPct(team.winProbability, false)} to win`}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

function MatchupCard({
  matchup,
  id,
  onOpen,
  toiletBowl = false,
}: {
  matchup: Matchup;
  id?: string;
  onOpen?: () => void;
  toiletBowl?: boolean;
}) {
  const [a, b] = matchup.teams;
  const upcoming = matchup.status === "upcoming";
  const chip = STATUS_CHIP[matchup.status];
  // Projections only matter until the games are over.
  const showProjection = matchup.status !== "final" && a.projectedPoints !== null && b.projectedPoints !== null;
  const favorite = showProjection
    ? projectedWinner(
        { name: displayName(a), projected: a.projectedPoints! },
        { name: displayName(b), projected: b.projectedPoints! },
      )
    : null;
  const body = (
    <Stack spacing={2} sx={{ p: 2.5 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Chip size="small" label={chip.label} color={chip.color} variant="outlined" />
        {matchup.isPlayoffs && <Chip size="small" label="Playoffs" color="primary" variant="outlined" />}
        {toiletBowl && <Chip size="small" label="Toilet Bowl" variant="outlined" />}
        {onOpen && (
          <Typography variant="caption" color="primary" sx={{ ml: "auto", fontWeight: 600 }}>
            View lineups →
          </Typography>
        )}
      </Stack>
      <TeamRow
        team={a}
        upcoming={upcoming}
        showProjection={showProjection}
        leading={!upcoming && a.points > b.points}
      />
      <TeamRow
        team={b}
        upcoming={upcoming}
        showProjection={showProjection}
        leading={!upcoming && b.points > a.points}
      />
      {showProjection && (
        <Typography variant="body2" color="text.secondary" data-testid="projected-winner">
          {favorite ? (
            <>
              Projected winner:{" "}
              <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                {favorite}
              </Box>{" "}
              by {Math.abs(a.projectedPoints! - b.projectedPoints!).toFixed(2)}
              {(() => {
                const fav = displayName(a) === favorite ? a : b;
                return fav.winProbability !== null ? ` (${winPct(fav.winProbability, false)} chance)` : "";
              })()}
            </>
          ) : (
            "Projected to tie"
          )}
        </Typography>
      )}
    </Stack>
  );
  return (
    <Card variant="outlined" component="article" id={id}>
      {onOpen ? (
        <CardActionArea
          onClick={onOpen}
          aria-label={`View lineups: ${displayName(a)} vs. ${displayName(b)}`}
        >
          {body}
        </CardActionArea>
      ) : (
        body
      )}
    </Card>
  );
}

function ByeCard({
  bye,
  upcoming,
  final,
  onOpen,
}: {
  bye: RosterBye;
  upcoming: boolean;
  final: boolean;
  onOpen: () => void;
}) {
  const { team } = bye;
  return (
    <Card variant="outlined" component="article" id={bye.id}>
      <CardActionArea onClick={onOpen} aria-label={`View roster: ${team.manager}, bye`}>
        <Stack spacing={2} sx={{ p: 2.5 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Chip
              size="small"
              label={bye.bracket === "playoffs" ? "Playoff bye" : "Toilet Bowl bye"}
              color={bye.bracket === "playoffs" ? "primary" : "default"}
              variant="outlined"
            />
            <Typography variant="caption" color="primary" sx={{ ml: "auto", fontWeight: 600 }}>
              View roster →
            </Typography>
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Avatar src={teamImage(team.manager, team.logoUrl) ?? undefined} alt={team.manager}>
              {team.manager.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 700 }}>
                {team.manager}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                No opponent, but the points still count toward the Most Points Race
              </Typography>
            </Box>
            <Typography
              variant="h6"
              component="p"
              data-testid="team-points"
              sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
            >
              {upcoming ? "–" : (team.points ?? 0).toFixed(2)}
            </Typography>
          </Stack>
          {!final && (
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
              Projected: {liveProjection(team).toFixed(2)}
            </Typography>
          )}
        </Stack>
      </CardActionArea>
    </Card>
  );
}

/**
 * Snapshot matchups as scoreboard matchups. Before kickoff they're upcoming
 * with no points; a live or final snapshot shows each team's points so far.
 */
export function snapshotToMatchups(snapshot: WeekMatchups): Matchup[] {
  const status = snapshot.status ?? "upcoming";
  return snapshot.matchups.map((m) => ({
    status,
    isPlayoffs: m.bracket === "playoffs",
    teams: m.teams.map((t, i) => ({
      key: `${m.id}-${t.manager}`,
      name: t.manager,
      manager: t.manager,
      logoUrl: t.logoUrl,
      points: status === "upcoming" ? 0 : (t.points ?? 0),
      projectedPoints: liveProjection(t),
      winProbability:
        status === "final" ? null : winChance(t, m.teams[1 - i], GAME_SD),
    })) as [ScoreboardTeam, ScoreboardTeam],
  }));
}

export default function Matchups({ snapshot: weekSnapshot = currentMatchups }: { snapshot?: WeekMatchups | null }) {
  const [scoreboard, setScoreboard] = useState<Scoreboard | null>(null);
  const [live, setLive] = useState<LivePoints | null>(null);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { user, ready } = useAuth();
  const { isOpen: recapOpen } = useRecap();
  const me = user?.manager ?? null;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(SCOREBOARD_URL, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as Scoreboard;
        if (!cancelled) {
          setScoreboard(data);
          setFailed(false);
        }
      } catch {
        // Keep showing the last good scoreboard if a refresh fails.
        if (!cancelled) setFailed(true);
      }
    }

    async function loadLive() {
      try {
        const res = await fetch(LIVE_POINTS_URL, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as LivePoints;
        if (!cancelled) setLive(data);
      } catch {
        // No live points (off-season, or ESPN is down): the weekly file's points stand.
      }
    }

    load();
    loadLive();
    const timer = setInterval(() => {
      load();
      loadLive();
    }, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Open a matchup from a deep link (#matchups/<id>), including back/forward.
  useEffect(() => {
    const sync = () => {
      const { tab, anchor } = parseHash(window.location.hash);
      setOpenId(tab === "matchups" && anchor ? anchor : null);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // The week's lineups, with ESPN's live points laid over them while games are on.
  const snapshot = useMemo(
    () => (weekSnapshot ? applyLivePoints(weekSnapshot, live) : weekSnapshot),
    [weekSnapshot, live],
  );
  const liveUpdatedAt = weekSnapshot && liveAppliesTo(weekSnapshot, live) ? live.updatedAt : null;

  // The snapshot (with rosters) wins unless the live scoreboard is for a newer week.
  const useSnapshot = snapshot !== null && (scoreboard === null || scoreboard.week <= snapshot.week);
  const week = useSnapshot ? snapshot.week : scoreboard?.week;
  const matchups = useSnapshot ? snapshotToMatchups(snapshot) : scoreboard?.matchups;
  const open: RosterMatchup | null = useSnapshot ? (snapshot.matchups.find((m) => m.id === openId) ?? null) : null;
  const byes = useSnapshot ? (snapshot.byes ?? []) : [];
  const openBye: RosterBye | null = byes.find((b) => b.id === openId) ?? null;

  // When a logged-in manager lands on the site, open their own matchup, or
  // their roster if they're on a bye. Waits for the weekly recap pop-up to be
  // closed first, and stays out of the way of a deep link.
  useEffect(() => {
    if (openedOwnMatchup || !ready || !snapshot || !useSnapshot || recapOpen) return;
    if (!me) return;
    openedOwnMatchup = true;
    if (window.location.hash) return;
    const mine =
      snapshot.matchups.find((m) => m.teams.some((t) => t.manager === me))?.id ??
      snapshot.byes?.find((b) => b.team.manager === me)?.id;
    if (mine) openMatchup(mine);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, me, recapOpen, useSnapshot, snapshot]);

  function openMatchup(id: string) {
    setOpenId(id);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#matchups/${id}`);
  }

  function close() {
    setOpenId(null);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  }

  return (
    <Box component="section" id="matchups" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ justifyContent: "space-between", alignItems: { sm: "baseline" }, mb: useSnapshot ? 1 : 3 }}
        >
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            {week ? `Week ${week} Matchups` : "Matchups"}
          </Typography>
          {!useSnapshot && scoreboard && (
            <Typography variant="body2" color="text.secondary">
              {scoreboard.leagueUrl ? (
                <Link href={scoreboard.leagueUrl} color="inherit" underline="hover">
                  {scoreboard.leagueName}
                </Link>
              ) : (
                scoreboard.leagueName
              )}
              {" · Updated "}
              {new Date(scoreboard.updatedAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
            </Typography>
          )}
          {useSnapshot && (
            <Link href={LEAGUE_URL} variant="body2" color="text.secondary" underline="hover">
              View on Yahoo
            </Link>
          )}
        </Stack>
        {useSnapshot && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {liveUpdatedAt
              ? `Live scores from ESPN with league scoring, updated ${new Date(liveUpdatedAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}. Yahoo's official totals can differ slightly. `
              : snapshot.note
                ? `${snapshot.note} `
                : ""}
            Tap a matchup to see both lineups.
          </Typography>
        )}

        {matchups ? (
          matchups.length > 0 ? (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
              {matchups.map((matchup, i) => {
                const roster = useSnapshot ? snapshot.matchups[i] : null;
                return (
                  <MatchupCard
                    key={matchup.teams.map((t) => t.key).join("-")}
                    matchup={matchup}
                    id={roster?.id}
                    onOpen={roster ? () => openMatchup(roster.id) : undefined}
                    toiletBowl={roster?.bracket === "toiletbowl"}
                  />
                );
              })}
            </Box>
          ) : (
            <Typography color="text.secondary">No matchups this week.</Typography>
          )
        ) : failed ? (
          <Typography color="text.secondary">Matchups aren&apos;t available right now. Check back soon.</Typography>
        ) : (
          <Box
            aria-label="Loading matchups"
            sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}
          >
            {[0, 1].map((i) => (
              <Skeleton key={i} variant="rounded" height={160} />
            ))}
          </Box>
        )}
        {matchups && byes.length > 0 && (
          <Box sx={{ mt: 4 }}>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700, mb: 1.5 }}>
              On a bye
            </Typography>
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
              {byes.map((b) => (
                <ByeCard
                  key={b.id}
                  bye={b}
                  upcoming={(snapshot?.status ?? "upcoming") === "upcoming"}
                  final={snapshot?.status === "final"}
                  onOpen={() => openMatchup(b.id)}
                />
              ))}
            </Box>
          </Box>
        )}
      </Container>
      {useSnapshot && (
        <MatchupDetail
          matchup={open}
          bye={openBye}
          me={me}
          week={snapshot.week}
          note={snapshot.note}
          final={snapshot.status === "final"}
          onClose={close}
        />
      )}
    </Box>
  );
}
