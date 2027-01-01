"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { CSSObject, Theme } from "@mui/material/styles";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import WcIcon from "@mui/icons-material/Wc";
import { ordinal, placeLabel, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";

/** Live points for the week being played, by manager, for games that aren't final yet. */
export type LiveScores = {
  week: number;
  /** `pace`: ahead of ("over") or behind ("under") the team's pre-game projection. */
  teams: Record<string, { points: number; proj: number; done?: boolean; pace?: "over" | "under" | null }>;
};

/** Opens the matchup screen for a bracket game: its week and both managers. */
export type OpenGame = (week: number, a: string, b: string) => void;

// The bracket drawn as a bracket: one column per week plus the winner's box, games joined by lines.
// A round that doesn't feed the next in pairs (Round 1 into the reseeded semifinals, or Second Season's
// Wild Card round into the Divisional) is joined by dashed lines, since who meets whom isn't fixed until
// the round is over. On a phone it's the same
// drawing, scrolled sideways, with the placement games side by side under it. With `onOpen`, a game whose two teams are known is a button that opens
// the matchup screen (only for weeks `canOpen` allows: ones with lineups to show). Placement games sit
// under the bracket, each in its week's column.

const GAP = 32; // px between columns, where the lines run
/** The picked week's outline, on top of the card's own border. */
const MARK = "0 0 0 1px var(--mui-palette-primary-main)";
const LINE = "text.disabled";

function record(t: SeededTeam): string {
  return t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;
}

function slotSeed(slot: Slot): number {
  return "seed" in slot ? slot.seed : Infinity;
}

/** Index of the slot that wins: higher score, or the higher seed on a tie. */
function winnerIndex(game: BracketGame): 0 | 1 | null {
  if (!game.scores) return null;
  const [a, b] = game.scores;
  if (a !== b) return a > b ? 0 : 1;
  return slotSeed(game.slots[0]) <= slotSeed(game.slots[1]) ? 0 : 1;
}

type Tag = { label: string; color: "success.main" | "error.main" | "text.secondary" };

function TeamRow({
  slot,
  seeded,
  score,
  proj,
  pace,
  bold,
  tag,
  byeSeed,
  last,
  narrow,
}: {
  slot: Slot;
  seeded: SeededTeam[];
  score?: number;
  proj?: number;
  pace?: "over" | "under" | null;
  bold?: boolean;
  tag?: Tag;
  byeSeed: (seed: number) => boolean;
  last?: boolean;
  narrow?: boolean;
}) {
  const team = "seed" in slot ? seeded.find((t) => t.seed === slot.seed) : undefined;
  return (
    <Stack
      direction="row"
      spacing={narrow ? 0.75 : 1}
      sx={{
        alignItems: "center",
        minHeight: 44,
        px: narrow ? 0.875 : 1.25,
        py: 0.5,
        borderBottom: last ? 0 : 1,
        borderColor: "divider",
      }}
    >
      {team ? (
        <Box
          component="span"
          sx={{
            width: 22,
            height: 22,
            flexShrink: 0,
            borderRadius: 0.75,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "0.75rem",
            fontWeight: 700,
            bgcolor: byeSeed(team.seed) ? "primary.main" : "secondary.main",
            color: byeSeed(team.seed) ? "primary.contrastText" : "secondary.contrastText",
          }}
        >
          {team.seed}
        </Box>
      ) : (
        <Box
          component="span"
          aria-hidden
          sx={{
            width: 22,
            height: 22,
            flexShrink: 0,
            borderRadius: 0.75,
            border: 1,
            borderStyle: "dashed",
            borderColor: LINE,
          }}
        />
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {team ? (
          <Typography
            component="span"
            sx={{
              fontWeight: bold ? 700 : 500,
              fontSize: narrow ? "0.84rem" : "0.9rem",
              display: "block",
              lineHeight: 1.25,
            }}
            noWrap
          >
            {team.manager}
          </Typography>
        ) : (
          <Typography
            component="span"
            color="textSecondary"
            sx={{ fontStyle: "italic", fontSize: "0.82rem", display: "block", lineHeight: 1.25 }}
          >
            {"label" in slot ? slot.label : "TBD"}
          </Typography>
        )}
        {team && (
          <Typography
            component="span"
            color="textSecondary"
            sx={{ fontSize: "0.75rem", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", mr: 0.75 }}
          >
            {record(team)}
          </Typography>
        )}
        {tag && (
          <Typography
            component="span"
            sx={{
              color: tag.color,
              fontSize: "0.72rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {tag.label}
          </Typography>
        )}
      </Box>
      {score !== undefined && (
        <Box sx={{ textAlign: "right", lineHeight: 1.1, flexShrink: 0 }}>
          <Typography
            component="span"
            sx={{
              display: "block",
              fontWeight: bold ? 700 : 400,
              fontVariantNumeric: "tabular-nums",
              fontSize: narrow ? "0.84rem" : "0.95rem",
              color: pace === "over" ? "success.main" : pace === "under" ? "error.main" : undefined,
            }}
            data-pace={pace ?? undefined}
          >
            {score.toFixed(2)}
          </Typography>
          {proj !== undefined && (
            <Typography
              component="span"
              color="textSecondary"
              sx={{ display: "block", fontSize: "0.72rem", fontVariantNumeric: "tabular-nums" }}
            >
              proj {proj.toFixed(2)}
            </Typography>
          )}
        </Box>
      )}
    </Stack>
  );
}

function GameCard({
  game,
  title,
  seeded,
  advances,
  final = false,
  place,
  live,
  week,
  weekLabel,
  byeSeed,
  narrow = false,
  onOpen,
}: {
  game: BracketGame;
  title: string;
  seeded: SeededTeam[];
  advances: PostseasonBracket["advances"];
  final?: boolean;
  /** A placement game: the place the winner takes. */
  place?: number;
  live?: LiveScores;
  week: number;
  weekLabel: (week: number) => string;
  byeSeed: (seed: number) => boolean;
  /** On a phone: tighter, with shorter words, so a row stays two lines. */
  narrow?: boolean;
  onOpen?: () => void;
}) {
  const w = winnerIndex(game);
  const tagFor = (i: 0 | 1): Tag | undefined => {
    if (w === null) return undefined;
    const won = i === w;
    if (place) {
      const finish = ordinal(won ? place : place + 1);
      return { label: narrow ? finish : `Finishes ${finish}`, color: won ? "success.main" : "text.secondary" };
    }
    // Lost, and went through on points. Short enough to fit beside the record and score.
    if (game.saved === i) return { label: "Through", color: "success.main" };
    if (advances === "winner")
      return won ? { label: final ? "Champion" : "Advances", color: "success.main" } : undefined;
    if (won) return { label: final ? "Survived" : "Safe", color: "success.main" };
    return { label: final ? "Lost the Toilet Bowl" : "Moves on", color: "error.main" };
  };
  // Live points while the game is on: both teams known, the week being played, no final score yet.
  const managers = game.slots.map((s) => ("seed" in s ? seeded.find((t) => t.seed === s.seed)?.manager : undefined));
  const liveRows =
    !game.scores && live && live.week === week ? managers.map((m) => (m ? live.teams[m] : undefined)) : undefined;
  const isLive = !!liveRows && liveRows.every(Boolean);
  // Nobody in it has anything left to play: over, though the week isn't closed yet.
  const over = isLive && liveRows!.every((r) => r!.done);
  const scores =
    game.scores ?? (isLive ? ([liveRows![0]!.points, liveRows![1]!.points] as [number, number]) : undefined);
  const leader = game.scores ? w : isLive && scores && scores[0] !== scores[1] ? (scores[0] > scores[1] ? 0 : 1) : null;

  const [nameA, nameB] = managers;
  return (
    <Box
      data-testid="bracket-game"
      {...(onOpen
        ? { component: ButtonBase, onClick: onOpen, "aria-label": `Open ${nameA} vs. ${nameB}, ${weekLabel(week)}` }
        : {})}
      sx={{
        width: "100%",
        // Never wider than its column, or the line to the next one runs into the box there.
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 1,
        bgcolor: "background.paper",
        overflow: "hidden",
        // As a button: laid out like the plain card, and it lifts on hover.
        ...(onOpen
          ? {
              display: "block",
              textAlign: "left",
              font: "inherit",
              color: "inherit",
              transition: "border-color 120ms, box-shadow 120ms",
              "&:hover": { borderColor: "primary.main", boxShadow: 2 },
            }
          : {}),
      }}
    >
      <Stack
        direction="row"
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          minHeight: 28,
          px: narrow ? 0.875 : 1.25,
          bgcolor: "action.hover",
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Typography
          component="span"
          sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}
        >
          {title}
        </Typography>
        {isLive && !over ? (
          <Box
            component="span"
            sx={{
              fontSize: "0.6875rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "error.contrastText",
              bgcolor: "error.main",
              borderRadius: 0.5,
              px: 0.75,
            }}
          >
            LIVE
          </Box>
        ) : game.scores || over ? (
          <Typography
            component="span"
            color="textSecondary"
            sx={{ fontSize: "0.72rem", fontWeight: 700, textTransform: "uppercase" }}
          >
            {game.scores ? "Final" : narrow ? "Too close" : "Too close to call"}
          </Typography>
        ) : null}
      </Stack>
      {([0, 1] as const).map((i) => (
        <TeamRow
          key={i}
          slot={game.slots[i]}
          seeded={seeded}
          score={scores?.[i]}
          proj={isLive && !over ? liveRows![i]!.proj : undefined}
          pace={isLive ? liveRows![i]!.pace : undefined}
          bold={leader === i}
          tag={tagFor(i)}
          byeSeed={byeSeed}
          last={i === 1}
          narrow={narrow}
        />
      ))}
    </Box>
  );
}

/** The box at the end: who won it all (or, in the Toilet Bowl, who lost it all). */
function EndBox({
  bracket,
  seeded,
  weekLabel,
  championLabel,
}: {
  bracket: PostseasonBracket;
  seeded: SeededTeam[];
  weekLabel: (week: number) => string;
  championLabel: string;
}) {
  const final = bracket.rounds[bracket.rounds.length - 1]?.games[0];
  const w = final ? winnerIndex(final) : null;
  const pick = w === null ? null : bracket.advances === "winner" ? w : ((1 - w) as 0 | 1);
  const slot = pick === null ? undefined : final!.slots[pick];
  const who = slot && "seed" in slot ? seeded.find((t) => t.seed === slot.seed)?.manager : undefined;
  const playoffs = bracket.advances === "winner";
  return (
    <Stack
      spacing={0.5}
      sx={{
        width: "100%",
        alignItems: "center",
        textAlign: "center",
        py: 2,
        px: 1,
        borderRadius: 1,
        border: 2,
        borderColor: playoffs ? "#b8860b" : "error.main",
        bgcolor: playoffs ? "rgba(250, 204, 21, 0.12)" : "rgba(198, 40, 40, 0.06)",
      }}
    >
      {playoffs ? (
        <EmojiEventsIcon sx={{ color: "#b8860b", fontSize: 32 }} />
      ) : (
        <WcIcon sx={{ color: "error.main", fontSize: 32 }} />
      )}
      <Typography
        sx={{
          fontFamily: "var(--font-display), 'Oswald', sans-serif",
          fontWeight: 700,
          fontSize: "1.15rem",
          lineHeight: 1.2,
        }}
      >
        {who ?? "TBD"}
      </Typography>
      <Typography color="textSecondary" sx={{ fontSize: "0.75rem" }}>
        {who
          ? playoffs
            ? championLabel
            : "Lost the Toilet Bowl"
          : `Decided ${weekLabel(bracket.rounds[bracket.rounds.length - 1]?.week)}`}
      </Typography>
    </Stack>
  );
}

/**
 * A postseason bracket. `live` fills in the points of the week being played, and `highlight` makes one
 * week's games stand out. `dense` is kept for the
 * beta's callers; the bracket looks the same everywhere.
 */
export default function BracketView({
  bracket,
  seeded,
  label,
  live,
  onOpen,
  canOpen = () => true,
  weekLabel = (week) => `Week ${week}`,
  championLabel = "League champion",
  highlight,
  finalFrame,
  gameFrame,
  endBox,
}: {
  bracket: PostseasonBracket;
  seeded: SeededTeam[];
  label: string;
  live?: LiveScores;
  dense?: boolean;
  onOpen?: OpenGame;
  /** Whether a week's games can be opened (a week with lineups to show). */
  canOpen?: (week: number) => boolean;
  /** What to call a week, where they aren't numbered (Second Season's rounds). */
  weekLabel?: (week: number) => string;
  championLabel?: string;
  /** The week whose games stand out. `taps` goes up when it's picked, which slides the bracket to it. */
  highlight?: { week: number; taps: number };
  /** Wraps the last round's game: the Championship and Toilet Bowl dress theirs up (src/components/finals). */
  finalFrame?: (card: ReactNode) => ReactNode;
  /** Wraps any other game, by its week and the managers in it: the Matchup of the Week dresses its own up. */
  gameFrame?: (card: ReactNode, week: number, managers: (string | undefined)[]) => ReactNode;
  /** In place of the winner's (or Toilet Bowl loser's) box. */
  endBox?: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const picked = highlight?.week;
  const taps = highlight?.taps ?? 0;
  useEffect(() => {
    const box = scroller.current;
    const column = box?.querySelector<HTMLElement>(`[data-week="${picked}"]`);
    if (!box || !column) return;
    const pad = parseFloat(getComputedStyle(box).paddingLeft) || 0;
    const left = column.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - pad;
    // A phone opens on the round being played; picking a week slides there.
    if (taps) box.scrollTo({ left, behavior: "smooth" });
    else box.scrollLeft = left;
  }, [picked, taps]);
  // The picked week's games stand out by their outline. The rest stay full strength: a finished score still has
  // to be readable.
  const mark = (week: number | undefined): CSSObject =>
    week === undefined || week !== picked
      ? {}
      : { "& [data-testid=bracket-game]": { borderColor: "primary.main", boxShadow: MARK } };
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const managerOf = (slot: Slot) => ("seed" in slot ? seeded.find((t) => t.seed === slot.seed)?.manager : undefined);
  const openerFor = (game: BracketGame, week: number) => {
    const [a, b] = game.slots.map(managerOf);
    return onOpen && a && b && canOpen(week) ? () => onOpen(week, a, b) : undefined;
  };
  const rounds = bracket.rounds;
  const last = rounds.length - 1;
  const byes = new Set(rounds[0]?.byes ?? []);
  const byeSeed = (s: number) => byes.has(s);
  const columns = rounds.length + 1;
  const half = `${GAP / 2}px`;
  const lineX = (dashed: boolean) => ({ borderTop: 2, borderTopStyle: dashed ? "dashed" : "solid", borderColor: LINE });

  const titleOf = (r: number, i: number) =>
    r === last ? rounds[r].name : rounds[r].games.length > 1 ? `Game ${i + 1}` : rounds[r].name;
  const cardFor = (g: BracketGame, r: number, i: number) => {
    const card = cardOf(g, r, i);
    if (r === last && finalFrame) return finalFrame(card);
    return gameFrame ? gameFrame(card, rounds[r].week, g.slots.map(managerOf)) : card;
  };
  const cardOf = (g: BracketGame, r: number, i: number) => (
    <GameCard
      game={g}
      title={titleOf(r, i)}
      seeded={seeded}
      advances={bracket.advances}
      final={r === last}
      live={live}
      week={rounds[r].week}
      weekLabel={weekLabel}
      byeSeed={byeSeed}
      narrow={phone}
      onOpen={openerFor(g, rounds[r].week)}
    />
  );
  // In the order they're played.
  const placement = [...(bracket.placement ?? [])].sort((a, b) => a.week - b.week);
  const placementCard = (g: (typeof placement)[number]) => (
    <GameCard
      game={g}
      title={placeLabel(g.place)}
      seeded={seeded}
      advances={bracket.advances}
      place={g.place}
      live={live}
      week={g.week}
      weekLabel={weekLabel}
      byeSeed={byeSeed}
      narrow={phone}
      onOpen={openerFor(g, g.week)}
    />
  );
  const byeList = (seeds: number[]) => (
    <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.75, mt: 1 }}>
      <Typography
        component="span"
        color="textSecondary"
        sx={{
          width: "100%",
          fontSize: "0.72rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
        }}
      >
        Byes
      </Typography>
      {seeds.map((seed) => (
        <Box
          key={seed}
          data-testid="bye-team"
          sx={{
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            px: 1.25,
            py: 0.25,
            fontSize: "0.8rem",
            whiteSpace: "nowrap",
          }}
        >
          <Box component="strong" sx={{ mr: 0.5 }}>
            {seed}
          </Box>
          {seeded.find((x) => x.seed === seed)?.manager ?? "TBD"}
        </Box>
      ))}
    </Stack>
  );

  return (
    <Box component="section" aria-label={label}>
      {/* On a phone it runs to the screen's edges, so a cut-off round shows there's more to scroll to. */}
      <Box
        ref={scroller}
        data-testid="bracket-scroll"
        sx={{ overflowX: "auto", overscrollBehaviorX: "contain", pb: 1, mx: { xs: -2, sm: 0 }, px: { xs: 2, sm: 0 } }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: `repeat(${rounds.length}, minmax(180px, 1fr)) minmax(124px, 0.7fr)`,
            gridTemplateRows: "auto 1fr auto",
            columnGap: `${GAP}px`,
            minWidth: rounds.length * 180 + 124 + (columns - 1) * GAP,
          }}
        >
          {rounds.map((round, r) => {
            const next = rounds[r + 1];
            // Into a round half the size, pairs of games meet at an elbow; into any other, straight across.
            const merges = !!next && next.games.length * 2 === round.games.length;
            const fromMerge = r > 0 && rounds[r - 1].games.length === round.games.length * 2;
            const dashedOut = !!next && !merges;
            return (
              <Box
                key={round.week}
                data-testid="bracket-round"
                data-week={round.week}
                sx={{
                  display: "grid",
                  gridColumn: r + 1,
                  gridRow: "1 / span 3",
                  gridTemplateRows: "subgrid",
                  ...mark(round.week),
                }}
              >
                <Typography
                  variant="overline"
                  color="textSecondary"
                  sx={{ fontWeight: 700, display: "block", lineHeight: 1.6, mb: 1 }}
                >
                  {weekLabel(round.week)} · {round.name}
                </Typography>
                <Box sx={{ display: "flex", flexDirection: "column", position: "relative" }}>
                  {round.games.map((g, i) => (
                    <Box
                      key={i}
                      sx={{
                        flex: 1,
                        display: "flex",
                        alignItems: "center",
                        py: 1,
                        position: "relative",
                        // Line out to the next column: all the way across, or halfway to the elbow.
                        "&::after": {
                          content: '""',
                          position: "absolute",
                          top: "50%",
                          right: next || r === last ? (merges ? `-${half}` : `-${GAP}px`) : 0,
                          width: merges ? half : `${GAP}px`,
                          ...lineX(dashedOut),
                        },
                        // The second half of an elbow, into this game.
                        ...(fromMerge
                          ? {
                              "&::before": {
                                content: '""',
                                position: "absolute",
                                top: "50%",
                                left: `-${half}`,
                                width: half,
                                ...lineX(false),
                              },
                            }
                          : {}),
                      }}
                    >
                      {cardFor(g, r, i)}
                    </Box>
                  ))}
                  {/* The elbow's upright, from the middle of the first game of each pair to the second. */}
                  {merges &&
                    Array.from({ length: Math.floor(round.games.length / 2) }, (_, k) => {
                      const n = round.games.length;
                      return (
                        <Box
                          key={k}
                          aria-hidden
                          sx={{
                            position: "absolute",
                            right: `-${half}`,
                            top: `${((2 * k + 0.5) / n) * 100}%`,
                            height: `${(1 / n) * 100}%`,
                            borderRight: 2,
                            borderColor: LINE,
                            mr: "-1px",
                          }}
                        />
                      );
                    })}
                </Box>
                <Box>{round.byes && round.byes.length > 0 && byeList(round.byes)}</Box>
              </Box>
            );
          })}
          <Box
            sx={{
              display: "grid",
              gridColumn: columns,
              gridRow: "1 / span 3",
              gridTemplateRows: "subgrid",
              ...mark(rounds[last]?.week),
            }}
          >
            <Typography
              variant="overline"
              color="textSecondary"
              sx={{ fontWeight: 700, display: "block", lineHeight: 1.6, mb: 1 }}
            >
              {bracket.advances === "winner" ? "Champion" : "Last place"}
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", py: 1 }}>
              {endBox ?? (
                <EndBox bracket={bracket} seeded={seeded} weekLabel={weekLabel} championLabel={championLabel} />
              )}
            </Box>
          </Box>
          {!phone && placement.length > 0 && (
            <Typography
              variant="overline"
              color="textSecondary"
              sx={{
                gridColumn: "1 / -1",
                gridRow: 4,
                fontWeight: 700,
                lineHeight: 1.6,
                mt: 2,
                pt: 1.5,
                mb: 1,
                borderTop: 1,
                borderColor: "divider",
              }}
            >
              Placement games
            </Typography>
          )}
          {/* Each one under the week it's played in. */}
          {!phone &&
            placement.map((g) => (
              <Box
                key={g.place}
                data-testid="placement-game"
                sx={{ gridColumn: rounds.findIndex((r) => r.week === g.week) + 1, gridRow: 5, ...mark(g.week) }}
              >
                {placementCard(g)}
              </Box>
            ))}
        </Box>
      </Box>
      {phone && placement.length > 0 && (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1.25, mt: 1 }}>
          {placement.map((g) => (
            <Box key={g.place} data-testid="placement-game" sx={mark(g.week)}>
              <Typography
                variant="overline"
                color="textSecondary"
                sx={{ fontWeight: 700, display: "block", lineHeight: 1.6, mb: 0.5 }}
              >
                {weekLabel(g.week)}
              </Typography>
              {placementCard(g)}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
