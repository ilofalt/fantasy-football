"use client";

import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import ResponsiveDialog from "./ResponsiveDialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { teamImage } from "@/content/teamImages";
import Alert from "@mui/material/Alert";
import {
  liveProjection,
  matchupDone,
  projectedWinner,
  winChance,
  winPct,
  lineupRows,
  STARTING_SLOTS,
  type RosterBye,
  type RosterMatchup,
  type RosterPlayer,
  type RosterTeam,
} from "@/lib/matchups/types";
import Permalink from "./Permalink";
import WinBar from "./WinBar";
import PlayerSheet from "./PlayerSheet";
import ButtonBase from "@mui/material/ButtonBase";
import { createContext, useContext, useState } from "react";

/** Opens a player's card from anywhere in the matchup window. */
const OpenPlayer = createContext<((p: RosterPlayer) => void) | null>(null);
import { GAME_SD } from "@/content/odds";
import { history } from "@/content/history";
import { seriesText } from "@/lib/history/stats";
import { needText, rosterNeed } from "@/lib/matchups/need";

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

/** "Amon-Ra St. Brown" -> "A. St. Brown", for narrow screens. Defenses keep their name. */
export function shortName(player: Pick<RosterPlayer, "name" | "position">): string {
  if (player.position === "DEF") return player.name;
  const [first, ...rest] = player.name.split(" ");
  return rest.length ? `${first.charAt(0)}. ${rest.join(" ")}` : player.name;
}

function ManagerHeader({
  team,
  align,
  projected,
  chance,
}: {
  team: RosterTeam;
  align: "left" | "right";
  projected?: number;
  /** Live chance to win, 0-1. */
  chance?: number;
}) {
  const right = align === "right";
  return (
    <Stack spacing={1} sx={{ alignItems: right ? "flex-end" : "flex-start", textAlign: right ? "right" : "left", minWidth: 0 }}>
      <Avatar
        src={teamImage(team.manager, team.logoUrl) ?? undefined}
        alt={team.manager}
        sx={{ width: { xs: 64, sm: 88 }, height: { xs: 64, sm: 88 }, fontSize: 32, bgcolor: "primary.main" }}
      >
        {team.manager.charAt(0).toUpperCase()}
      </Avatar>
      <Box sx={{ minWidth: 0, maxWidth: "100%" }}>
        <Typography variant="h6" component="p" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
          {team.manager}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {team.record} · {ordinal(team.rank)}
        </Typography>
      </Box>
      {team.points !== undefined && (
        <Typography variant="h4" component="p" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
          {team.points.toFixed(2)}
        </Typography>
      )}
      {projected !== undefined && (
        <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
          Projected {projected.toFixed(2)}
        </Typography>
      )}
      {chance !== undefined && (
        <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
          {winPct(chance, false)} to win
        </Typography>
      )}
    </Stack>
  );
}

function PlayerCell({ player, align }: { player: RosterPlayer | null; align: "left" | "right" }) {
  const right = align === "right";
  const open = useContext(OpenPlayer);
  if (!player) {
    return (
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: right ? "right" : "left", fontStyle: "italic" }}>
        Empty
      </Typography>
    );
  }
  const isDefense = player.position === "DEF";
  const dim = player.slot === "IR" || player.game === "Bye";
  return (
    // Tapping a player opens his card: his game live, bio, news, game log and stats.
    <ButtonBase
      onClick={open ? () => open(player) : undefined}
      disabled={!open}
      aria-label={`Open ${player.name}`}
      sx={{ display: "block", width: "100%", minWidth: 0, textAlign: "inherit", borderRadius: 1, "&:hover": { bgcolor: open ? "action.hover" : undefined } }}
    >
    <Stack direction={right ? "row-reverse" : "row"} spacing={1.25} sx={{ alignItems: "center", minWidth: 0, opacity: dim ? 0.6 : 1 }}>
      <Avatar
        src={player.imageUrl ?? undefined}
        alt={player.name}
        variant="rounded"
        slotProps={{ img: { style: { objectFit: isDefense ? "contain" : "cover", objectPosition: "top" } } }}
        sx={{
          width: { xs: 32, sm: 44 },
          height: { xs: 32, sm: 44 },
          bgcolor: "action.hover",
          color: "text.secondary",
          fontSize: 14,
          p: isDefense ? 0.5 : 0,
        }}
      >
        {player.name.charAt(0)}
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1, textAlign: right ? "right" : "left" }}>
        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: "0.8rem", sm: "0.875rem" } }} noWrap>
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
            {player.name}
          </Box>
          <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
            {shortName(player)}
          </Box>
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }} noWrap>
          {player.position} · {player.nflTeam}
          {player.slot === "IR" ? " · IR" : ""}
        </Typography>
        {/* His day so far at a glance (targets, catches, yards, TDs), on every screen. */}
        {player.statLine && (
          <Typography variant="caption" sx={{ display: "block", fontSize: { xs: "0.68rem", sm: "0.75rem" } }} noWrap title={player.statLine}>
            {player.statLine}
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }} noWrap>
          {player.game}
        </Typography>
      </Box>
      {player.points !== undefined && (
        <Typography
          variant="body2"
          sx={{ fontVariantNumeric: "tabular-nums", fontWeight: 600, flexShrink: 0, fontSize: { xs: "0.8rem", sm: "0.875rem" } }}
        >
          {player.points.toFixed(2)}
        </Typography>
      )}
    </Stack>
    </ButtonBase>
  );
}

function Row({ label, left, right }: { label: string; left: RosterPlayer | null; right: RosterPlayer | null }) {
  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
        columnGap: { xs: 0.75, sm: 2 },
        alignItems: "center",
        py: 1.25,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <PlayerCell player={left} align="left" />
      <Chip
        size="small"
        label={label}
        variant="outlined"
        sx={{ minWidth: { xs: 0, sm: 52 }, fontWeight: 700, fontSize: { xs: "0.65rem", sm: "0.8125rem" }, "& .MuiChip-label": { px: { xs: 0.75, sm: 1 } } }}
      />
      <PlayerCell player={right} align="right" />
    </Box>
  );
}

export function MatchupDetailContent({
  matchup,
  note,
  final: weekFinal = false,
  me = null,
}: {
  matchup: RosterMatchup;
  note?: string;
  /** The logged-in manager: their side of the win probability bar is green. */
  me?: string | null;
  /** Once the week is final, projections are hidden. */
  final?: boolean;
}) {
  const [a, b] = matchup.teams;
  const { starters, bench } = lineupRows(a, b);
  // Over once nobody in this game has anything left to play, even if the week isn't.
  const final = weekFinal || matchupDone(matchup);
  const gap = (a.points ?? 0) - (b.points ?? 0);
  const projA = final ? undefined : liveProjection(a);
  const projB = final ? undefined : liveProjection(b);
  const favorite =
    projA !== undefined && projB !== undefined
      ? projectedWinner({ name: a.manager, projected: projA }, { name: b.manager, projected: projB })
      : undefined;
  const chanceA = final ? undefined : winChance(a, b, GAME_SD);
  const chanceB = chanceA === undefined ? undefined : 1 - chanceA;
  // What the side that's behind needs from its best player still to play, and the chance he gets it.
  const behind = final ? null : rosterNeed(a, b);
  return (
    <Stack spacing={3}>
      <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", alignItems: "start", columnGap: 2 }}>
        <ManagerHeader team={a} align="left" projected={projA} chance={chanceA} />
        <Typography color="text.secondary" sx={{ alignSelf: "center", fontWeight: 700 }}>
          vs.
        </Typography>
        <ManagerHeader team={b} align="right" projected={projB} chance={chanceB} />
      </Box>
      {chanceA !== undefined && <WinBar a={a.manager} b={b.manager} chance={chanceA} me={me} />}
      {final && a.points !== undefined && b.points !== undefined && (
        <Typography variant="body2" sx={{ textAlign: "center" }} data-testid="result">
          {gap === 0 ? (
            "Final. Tied."
          ) : (
            <>
              Final: <strong>{gap > 0 ? a.manager : b.manager}</strong> won by {Math.abs(gap).toFixed(2)}
            </>
          )}
        </Typography>
      )}
      {favorite !== undefined && (
        <Typography variant="body2" sx={{ textAlign: "center" }}>
          {favorite ? (
            <>
              Projected winner: <strong>{favorite}</strong> by {Math.abs(projA! - projB!).toFixed(2)}
            </>
          ) : (
            "Projected to tie"
          )}
        </Typography>
      )}
      {behind && <NeedBox {...needText(behind.team, behind.opponent, behind.need, me)} />}
      <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", mt: "8px !important" }} data-testid="series">
        {seriesText(history, a.manager, b.manager, me)}
      </Typography>
      {note && (
        <Typography variant="body2" color="text.secondary">
          {note}
        </Typography>
      )}
      <Box>
        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Starters
        </Typography>
        <Box component="ul" aria-label="Starters" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {starters.map((r, i) => (
            <Row key={`${r.slot}-${i}`} label={r.slot === "W/R/T" ? "FLEX" : r.slot} left={r.left} right={r.right} />
          ))}
        </Box>
      </Box>
      {bench.length > 0 && (
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            Bench
          </Typography>
          <Box component="ul" aria-label="Bench" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {bench.map((r, i) => (
              <Row key={i} label="BN" left={r.left} right={r.right} />
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

/** "You need 18.4 from Travis Kelce to pass Daniel." and the chance he gets there. */
export function NeedBox({ headline, detail }: { headline: string; detail: string }) {
  return (
    <Box data-testid="need" sx={{ textAlign: "center", px: 1.5, py: 1, borderRadius: 1, bgcolor: "action.hover" }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {headline}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {detail}
      </Typography>
    </Box>
  );
}

export const byeLabel = (bye: RosterBye) => (bye.idle ? "No game" : bye.bracket === "playoffs" ? "Playoff bye" : "Toilet Bowl bye");

/** The message on a bye: no opponent, but the points still count for the Most Points Race. */
export function byeMessage(bye: RosterBye, isMe: boolean): string {
  const who = isMe ? "You have" : `${bye.team.manager} has`;
  const your = isMe ? "your" : "their";
  if (bye.idle) return `${who} no game this week. But the points scored still matter: ${your} lineup's points count toward the race for most points scored, and the season's points leader gets their dues back.`;
  return bye.bracket === "playoffs"
    ? `${who} a first-round playoff bye, so there's no opponent this week. But the points scored still matter: ${your} lineup's points count toward the race for most points scored, and the season's points leader gets their dues back.`
    : `${who} a Toilet Bowl bye, so there's nobody to lose to this week. But the points scored still matter: ${your} lineup's points count toward the race for most points scored, and the season's points leader gets their dues back.`;
}

function ByeRow({ label, player }: { label: string; player: RosterPlayer | null }) {
  return (
    <Box
      component="li"
      sx={{
        display: "grid",
        gridTemplateColumns: "auto minmax(0, 1fr)",
        columnGap: { xs: 1, sm: 2 },
        alignItems: "center",
        py: 1.25,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Chip
        size="small"
        label={label}
        variant="outlined"
        sx={{ minWidth: { xs: 0, sm: 52 }, fontWeight: 700, fontSize: { xs: "0.65rem", sm: "0.8125rem" } }}
      />
      <PlayerCell player={player} align="left" />
    </Box>
  );
}

export function ByeDetailContent({ bye, isMe = false, final = false }: { bye: RosterBye; isMe?: boolean; final?: boolean }) {
  const pool = [...bye.team.players];
  const starters = STARTING_SLOTS.map((slot) => {
    const i = pool.findIndex((p) => p.slot === slot);
    return { slot, player: i === -1 ? null : pool.splice(i, 1)[0] };
  });
  const bench = pool.filter((p) => p.slot === "BN" || p.slot === "IR");
  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start", justifyContent: "space-between" }}>
        <ManagerHeader team={{ ...bye.team, points: undefined }} align="left" />
        <Stack sx={{ alignItems: "flex-end", textAlign: "right" }}>
          <Chip
            size="small"
            label={byeLabel(bye)}
            color={bye.bracket === "playoffs" && !bye.idle ? "primary" : "default"}
            variant="outlined"
            sx={{ mb: 1 }}
          />
          <Typography variant="caption" color="text.secondary">
            Points so far
          </Typography>
          <Typography variant="h4" component="p" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
            {(bye.team.points ?? 0).toFixed(2)}
          </Typography>
          {!final && (
            <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums", mt: 0.5 }}>
              Projected {liveProjection(bye.team).toFixed(2)}
            </Typography>
          )}
        </Stack>
      </Stack>
      <Alert severity="info" variant="outlined">
        {byeMessage(bye, isMe)}
      </Alert>
      <Box>
        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Starters
        </Typography>
        <Box component="ul" aria-label="Starters" sx={{ listStyle: "none", m: 0, p: 0 }}>
          {starters.map((r, i) => (
            <ByeRow key={`${r.slot}-${i}`} label={r.slot === "W/R/T" ? "FLEX" : r.slot} player={r.player} />
          ))}
        </Box>
      </Box>
      {bench.length > 0 && (
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            Bench
          </Typography>
          <Box component="ul" aria-label="Bench" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {bench.map((p) => (
              <ByeRow key={p.name} label={p.slot} player={p} />
            ))}
          </Box>
        </Box>
      )}
    </Stack>
  );
}

export default function MatchupDetail({
  matchup,
  bye = null,
  me = null,
  week,
  note,
  final = false,
  onClose,
}: {
  matchup: RosterMatchup | null;
  /** Whether the week is over, which hides projections. */
  final?: boolean;
  /** A team on a bye, shown on its own when no matchup is open. */
  bye?: RosterBye | null;
  /** The logged-in manager, so a bye can say "you". */
  me?: string | null;
  week: number;
  note?: string;
  onClose: () => void;
}) {
  const shownBye = matchup ? null : bye;
  const [player, setPlayer] = useState<RosterPlayer | null>(null);
  const title = matchup
    ? `${matchup.teams[0].manager} vs. ${matchup.teams[1].manager}`
    : shownBye
      ? shownBye.idle
        ? shownBye.team.manager
        : `${shownBye.team.manager}, ${shownBye.bracket === "playoffs" ? "playoff" : "Toilet Bowl"} bye`
      : "";
  const id = matchup?.id ?? shownBye?.id;
  return (
    <>
    <ResponsiveDialog
      open={matchup !== null || shownBye !== null}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      aria-labelledby="matchup-detail-title"
    >
      {id && (
        <>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 3, pt: 2 }}>
            <Typography id="matchup-detail-title" variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
              Week {week}: {title}
            </Typography>
            <Permalink tab="matchups" anchor={id} label={title} />
            <IconButton aria-label="Close" onClick={onClose} size="small">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Stack>
          <DialogContent>
            <OpenPlayer.Provider value={setPlayer}>
            {matchup ? (
              <MatchupDetailContent matchup={matchup} note={note} final={final} me={me} />
            ) : (
              shownBye && <ByeDetailContent bye={shownBye} isMe={shownBye.team.manager === me} final={final} />
            )}
            </OpenPlayer.Provider>
          </DialogContent>
        </>
      )}
    </ResponsiveDialog>
    {/* Outside the matchup window, so swiping the card closed can't swipe the matchup closed too. */}
    <PlayerSheet player={player} week={week} onClose={() => setPlayer(null)} />
    </>
  );
}
