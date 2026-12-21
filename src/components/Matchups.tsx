"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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
  matchupDone,
  type RosterBye,
  type RosterMatchup,
  type WeekMatchups,
} from "@/lib/matchups/types";
import { GAME_SD } from "@/content/odds";
import { teamImage } from "@/content/teamImages";
import { useWeekFile } from "@/lib/live/useLiveWeek";
import { finishWeek } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import { placeLabel } from "@/content/postseason";
import { applyLivePoints, liveAppliesTo } from "@/lib/live/apply";
import { useLivePoints } from "@/lib/live/liveStore";
import { parseHash } from "@/lib/permalink";
import { managerForTeamKey } from "@/content/managers";
import { history } from "@/content/history";
import { seriesText } from "@/lib/history/stats";
import MatchupDetail, { byeLabel } from "./MatchupDetail";
import { useAuth } from "./AuthProvider";
import { useRecap } from "./WeeklyRecap";

export const SCOREBOARD_URL = "/data/scoreboard.json";
/** ESPN live points for every NFL player this week, written by the scoreboard Lambda every minute. */
export const LIVE_POINTS_URL = "/data/live-points.json";
const REFRESH_MS = 60_000;
const LEAGUE_URL = "https://football.fantasysports.yahoo.com/f1/55635";

const STATUS_CHIP: Record<MatchupStatus, { label: string; color: "error" | "default" }> = {
  live: { label: "Live", color: "error" },
  final: { label: "Final", color: "default" },
  upcoming: { label: "Upcoming", color: "default" },
};

const GROUP_LABEL: Record<string, string> = { playoffs: "Playoffs", toiletbowl: "Toilet Bowl", week: "This week" };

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
  // On a phone the row is one compact line (name, win chance, score) so every matchup fits on one screen.
  const name = displayName(team);
  return (
    <Stack direction="row" spacing={{ xs: 1.25, sm: 2 }} sx={{ alignItems: "center" }}>
      <Avatar
        src={teamImage(name, team.logoUrl) ?? undefined}
        alt={name}
        sx={{ width: { xs: 28, sm: 40 }, height: { xs: 28, sm: 40 } }}
      >
        {name.charAt(0).toUpperCase()}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: leading ? 700 : 400 }}>
          {name}
        </Typography>
      </Box>
      {showProjection && team.winProbability !== null && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: { xs: "block", sm: "none" }, fontVariantNumeric: "tabular-nums" }}
        >
          {winPct(team.winProbability, false)}
        </Typography>
      )}
      <Box sx={{ textAlign: "right", minWidth: { xs: 56, sm: 0 } }}>
        <Typography
          variant="h6"
          component="p"
          data-testid="team-points"
          sx={{
            fontWeight: leading ? 700 : 400,
            fontVariantNumeric: "tabular-nums",
            fontSize: { xs: "1.1rem", sm: undefined },
            lineHeight: { xs: 1.3, sm: undefined },
          }}
        >
          {upcoming ? "–" : team.points.toFixed(2)}
        </Typography>
        {showProjection && team.projectedPoints !== null && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontVariantNumeric: "tabular-nums", display: { xs: "none", sm: "block" } }}
          >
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
  place,
  me = null,
}: {
  matchup: Matchup;
  id?: string;
  onOpen?: () => void;
  toiletBowl?: boolean;
  /** A placement game: the place the winner takes. */
  place?: number;
  /** The logged-in manager, so the all-time record can say "You lead". */
  me?: string | null;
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
  const gap = Math.abs(a.points - b.points);
  const body = (
    <Stack spacing={{ xs: 0.5, sm: 2 }} sx={{ px: { xs: 1.25, sm: 2.5 }, py: { xs: 1, sm: 2.5 } }}>
      {/* On a phone the status and bracket move to the headings above the cards. */}
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", display: { xs: "none", sm: "flex" } }}>
        <Chip size="small" label={chip.label} color={chip.color} variant="outlined" />
        {matchup.isPlayoffs && !place && <Chip size="small" label="Playoffs" color="primary" variant="outlined" />}
        {place && <Chip size="small" label={placeLabel(place)} variant="outlined" />}
        {toiletBowl && !place && <Chip size="small" label="Toilet Bowl" variant="outlined" />}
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
        <Typography
          variant="body2"
          color="text.secondary"
          data-testid="projected-winner"
          sx={{ display: { xs: "none", sm: "block" } }}
        >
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
      {matchup.status === "final" && (
        <Typography variant="body2" color="text.secondary" data-testid="result" sx={{ display: { xs: "none", sm: "block" } }}>
          {gap === 0 ? (
            "Tied"
          ) : (
            <>
              <Box component="span" sx={{ fontWeight: 700, color: "text.primary" }}>
                {displayName(a.points > b.points ? a : b)}
              </Box>{" "}
              won by {gap.toFixed(2)}
            </>
          )}
        </Typography>
      )}
      {/* The all-time series between the two. Phones keep the card to two lines; it's in the matchup window there. */}
      <Typography variant="body2" color="text.secondary" data-testid="card-series" sx={{ display: { xs: "none", sm: "block" }, mt: { sm: "2px !important" } }}>
        {seriesText(history, displayName(a), displayName(b), me)}
      </Typography>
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
        <Stack spacing={2} sx={{ p: { xs: 1.25, sm: 2.5 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", display: { xs: "none", sm: "flex" } }}>
            <Chip
              size="small"
              label={byeLabel(bye)}
              color={bye.bracket === "playoffs" && !bye.idle ? "primary" : "default"}
              variant="outlined"
            />
            <Typography variant="caption" color="primary" sx={{ ml: "auto", fontWeight: 600 }}>
              View roster →
            </Typography>
          </Stack>
          <Stack direction="row" spacing={{ xs: 1.25, sm: 2 }} sx={{ alignItems: "center" }}>
            <Avatar
              src={teamImage(team.manager, team.logoUrl) ?? undefined}
              alt={team.manager}
              sx={{ width: { xs: 28, sm: 40 }, height: { xs: 28, sm: 40 } }}
            >
              {team.manager.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontWeight: 700 }}>
                {team.manager}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
                No opponent, but the points still count toward the Most Points Race
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: { xs: "block", sm: "none" }, fontVariantNumeric: "tabular-nums" }}
              >
                {byeLabel(bye)}
                {!final && ` · Proj ${liveProjection(team).toFixed(2)}`}
              </Typography>
            </Box>
            <Typography
              variant="h6"
              component="p"
              data-testid="team-points"
              sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", fontSize: { xs: "1.1rem", sm: undefined } }}
            >
              {upcoming ? "–" : (team.points ?? 0).toFixed(2)}
            </Typography>
          </Stack>
          {!final && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontVariantNumeric: "tabular-nums", display: { xs: "none", sm: "block" } }}
            >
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
  return snapshot.matchups.map((m) => {
    // A game is final as soon as nobody in it has anything left to play, even while the week goes on.
    const status = snapshot.status === "live" && matchupDone(m) ? "final" : (snapshot.status ?? "upcoming");
    return {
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
    };
  });
}

export default function Matchups({ snapshot: given }: { snapshot?: WeekMatchups | null }) {
  const file = useWeekFile();
  const weekSnapshot = given === undefined ? file : given;
  const { results } = useLeague();
  const [scoreboard, setScoreboard] = useState<Scoreboard | null>(null);
  // The site's one shared copy of the live points, so the player card and this page always agree.
  const live = useLivePoints();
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

    load();
    const timer = setInterval(load, REFRESH_MS);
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
    () => (weekSnapshot ? finishWeek(applyLivePoints(weekSnapshot, live), results[String(weekSnapshot.week)]) : weekSnapshot),
    [weekSnapshot, live, results],
  );
  const liveUpdatedAt = weekSnapshot && snapshot?.status !== "final" && liveAppliesTo(weekSnapshot, live) ? live.updatedAt : null;

  // The snapshot (with rosters) wins unless the live scoreboard is for a newer week.
  const useSnapshot = snapshot !== null && (scoreboard === null || scoreboard.week <= snapshot.week);
  const week = useSnapshot ? snapshot.week : scoreboard?.week;
  const matchups = useSnapshot ? snapshotToMatchups(snapshot) : scoreboard?.matchups;
  const open: RosterMatchup | null = useSnapshot ? (snapshot.matchups.find((m) => m.id === openId) ?? null) : null;
  const byes = useSnapshot ? (snapshot.byes ?? []) : [];
  const openBye: RosterBye | null = byes.find((b) => b.id === openId) ?? null;

  // Whenever the Matchups tab is shown (landing on the site or coming back from another tab), a
  // logged-in manager sees their own matchup, or their roster if they're on a bye. Waits for the
  // weekly recap pop-up to be closed first, and stays out of the way of a link to another matchup.
  const openedOwnMatchup = useRef(false);
  useEffect(() => {
    if (openedOwnMatchup.current || !ready || !snapshot || !useSnapshot || recapOpen) return;
    if (!me) return;
    openedOwnMatchup.current = true;
    if (parseHash(window.location.hash).anchor) return;
    const mine =
      snapshot.matchups.find((m) => m.teams.some((t) => t.manager === me))?.id ??
      snapshot.byes?.find((b) => b.team.manager === me)?.id;
    if (mine) openMatchup(mine);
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
          direction={{ xs: useSnapshot ? "row" : "column", sm: "row" }}
          spacing={1}
          sx={{
            justifyContent: "space-between",
            alignItems: { xs: useSnapshot ? "baseline" : "stretch", sm: "baseline" },
            mb: useSnapshot ? { xs: 0.5, sm: 1 } : 3,
          }}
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
          <Typography color="text.secondary" sx={{ mb: { xs: 1.5, sm: 3 }, typography: { xs: "body2", sm: "body1" } }}>
            {liveUpdatedAt
              ? `Live scores from ESPN with league scoring, updated ${new Date(liveUpdatedAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}. Yahoo's official totals can differ slightly. `
              : ""}
            {snapshot.carried ? `Lineups are carried over from Week ${snapshot.week - 1} until they're updated from Yahoo. ` : ""}
            Tap a matchup to see both lineups.
          </Typography>
        )}

        {matchups ? (
          matchups.length > 0 ? (
            <Box sx={{ display: "grid", gap: { xs: 1, sm: 2 }, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
              {matchups.map((matchup, i) => {
                const roster = useSnapshot ? snapshot.matchups[i] : null;
                // On a phone, a small heading starts each bracket (or the week's games) in place of the card chips.
                const groupOf = (j: number) =>
                  (useSnapshot && snapshot.matchups[j]?.place ? placeLabel(snapshot.matchups[j].place!) : undefined) ??
                  (useSnapshot ? snapshot.matchups[j]?.bracket : undefined) ??
                  (matchups[j].isPlayoffs ? "playoffs" : "week");
                const group = groupOf(i);
                const prev = i > 0 ? groupOf(i - 1) : null;
                return (
                  <Fragment key={matchup.teams.map((t) => t.key).join("-")}>
                    {group !== prev && (
                      <Typography
                        variant="overline"
                        component="h3"
                        color="text.secondary"
                        sx={{
                          display: { xs: "block", sm: "none" },
                          lineHeight: 1.6,
                          fontWeight: 700,
                          mt: i > 0 ? 0.5 : 0,
                        }}
                      >
                        {GROUP_LABEL[group] ?? group} · {STATUS_CHIP[matchup.status].label}
                      </Typography>
                    )}
                    <MatchupCard
                      matchup={matchup}
                      id={roster?.id}
                      onOpen={roster ? () => openMatchup(roster.id) : undefined}
                      toiletBowl={roster?.bracket === "toiletbowl"}
                      place={roster?.place}
                      me={me}
                    />
                  </Fragment>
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
          <Box sx={{ mt: { xs: 2, sm: 4 } }}>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700, mb: { xs: 1, sm: 1.5 } }}>
              {byes.some((b) => b.idle) ? "No game this week" : "On a bye"}
            </Typography>
            <Box sx={{ display: "grid", gap: { xs: 1, sm: 2 }, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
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
          final={snapshot.status === "final"}
          onClose={close}
        />
      )}
    </Box>
  );
}
