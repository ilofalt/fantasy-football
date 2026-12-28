import { enteredFinal, type RosterPlayer, type RosterTeam, type WeekMatchups } from "@/lib/matchups/types";
import { gameLeft } from "./progress";
import { finalLine, liveLine, playerKey, type LivePoints } from "./types";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** True when the live file is for the same NFL week as the lineups and has something to show. */
export function liveAppliesTo(snapshot: WeekMatchups, live: LivePoints | null): live is LivePoints {
  return (
    live !== null &&
    snapshot.status !== "final" &&
    live.seasonType === 2 &&
    live.week === snapshot.week &&
    Object.values(live.games).some((g) => g.state !== "pre")
  );
}

function livePlayer(player: RosterPlayer, live: LivePoints): RosterPlayer {
  const game = live.games[player.nflTeam];
  // Bye week or not kicked off yet: keep what the snapshot has.
  if (!game || game.state === "pre") return player;
  const entry =
    player.position === "DEF" ? live.defenses[player.nflTeam] : live.players[playerKey(player.name, player.nflTeam)];
  // His game is over and the file has Yahoo's points for it: those stand. ESPN only adds the
  // at-a-glance box (a defense's is the file's scoring line, so it agrees with the points).
  if (enteredFinal(player)) {
    const glance = entry?.box ?? player.line ?? entry?.line;
    return glance ? { ...player, statLine: glance } : player;
  }
  // His game has started: ESPN's points if he's recorded a stat, else what we
  // had (a name ESPN spells differently keeps the last hand-entered value), else 0.
  // gameLeft lets the live projection keep counting the rest of his game.
  const left = gameLeft(game);
  const statLine = entry?.box ?? entry?.line;
  // In place of the kickoff time the weekly file was saved with: the score, opponent and
  // clock while it's on ("14-7 vs MIA · Q3 4:12"), then "Final W 28-7 vs MIA" once it's over.
  const line = finalLine(game) ?? liveLine(game);
  return {
    ...player,
    ...(line ? { game: line } : {}),
    points: entry?.points ?? player.points ?? 0,
    ...(left > 0 ? { gameLeft: left } : {}),
    ...(statLine ? { statLine } : {}),
  };
}

function liveTeam(team: RosterTeam, live: LivePoints): RosterTeam {
  const players = team.players.map((p) => livePlayer(p, live));
  const points = round2(
    players.filter((p) => p.slot !== "BN" && p.slot !== "IR").reduce((sum, p) => sum + (p.points ?? 0), 0),
  );
  return { ...team, players, points };
}

/**
 * The week's lineups with ESPN's live points laid over them. Lineups still
 * come from the weekly file; only the points change.
 */
export function applyLivePoints(snapshot: WeekMatchups, live: LivePoints | null): WeekMatchups {
  if (!liveAppliesTo(snapshot, live)) return snapshot;
  return {
    ...snapshot,
    status: "live",
    matchups: snapshot.matchups.map((m) => ({
      ...m,
      teams: [liveTeam(m.teams[0], live), liveTeam(m.teams[1], live)],
    })),
    byes: snapshot.byes?.map((b) => ({ ...b, team: liveTeam(b.team, live) })),
  };
}
