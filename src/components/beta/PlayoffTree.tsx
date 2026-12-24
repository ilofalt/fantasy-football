"use client";

import { useState, type ReactNode, type Ref } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { winnerIndex } from "@/components/BracketView";
import ManagerAvatar from "@/components/ManagerAvatar";
import { ordinal, type BracketGame, type PostseasonBracket, type Slot } from "@/content/postseason";
import type { BetaState } from "@/lib/beta/types";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { useBeta } from "./BetaContext";
import { useTeamProjection, useTeamScore } from "./LeaguePanel";
import { useOpenMatchup } from "./Matchups";
import type { BetaBracketData } from "./useBrackets";

// The beta's Playoffs page: both brackets as three columns, one a week, that fit a phone without scrolling
// sideways. Round 1 has the byes as games of their own, each beside the Round 1 game that feeds its
// semifinal; the two semifinals join into the final. Every game for a place (3rd, 5th, 7th, 9th) sits
// under the bracket, in its week's column. The league site and Second Season use BracketView.

/** Between columns: phone, then larger. The final's lines reach back across it. */
const GAP = { xs: 10, sm: 32 };
const LINE = "text.disabled";

const seedOf = (s: Slot | undefined) => (s && "seed" in s ? s.seed : null);

type RoundOne = { bye: number } | { game: BracketGame };

/** Round 1 top to bottom: each bye, then the game whose team meets it in Round 2 (as far as that's known). */
function roundOne(bracket: PostseasonBracket): RoundOne[] {
  const [first, second] = bracket.rounds;
  const byes = [...(first.byes ?? [])];
  const left = [...first.games];
  const take = (g: BracketGame) => left.splice(left.indexOf(g), 1)[0];
  const pairs = second.games.map((g) => {
    const seeds = g.slots.map(seedOf);
    const bye = byes.find((b) => seeds.includes(b));
    const known = left.find((r) => r.slots.some((s) => seedOf(s) !== bye && seeds.includes(seedOf(s) ?? NaN)));
    return { bye, game: known && take(known) };
  });
  // Not decided yet: the game the favorites would come from, which is the last one left.
  const out = pairs.flatMap(({ bye, game }): RoundOne[] => {
    const feeds = game ?? left.pop();
    return [...(bye === undefined ? [] : [{ bye }]), ...(feeds ? [{ game: feeds }] : [])];
  });
  const shown = new Set(out.flatMap((r) => ("bye" in r ? [r.bye] : [])));
  return [...out, ...byes.filter((b) => !shown.has(b)).map((bye) => ({ bye })), ...left.map((game) => ({ game }))];
}

/** One team's half of a game: photo and seed, points over the projection, and the name. */
function Tile({
  slot,
  seeded,
  side,
  score,
  proj,
  live,
  lost,
  won,
  tag,
}: {
  slot?: Slot;
  seeded: SeededTeam[];
  side: "top" | "bottom";
  score?: string;
  proj?: number;
  live?: boolean;
  won?: boolean;
  lost?: boolean;
  tag?: string;
}) {
  const { me } = useBeta();
  const seed = seedOf(slot);
  const team = seeded.find((t) => t.seed === seed);
  const mine = !!team && team.manager === me;
  return (
    <Box
      sx={(t) => ({
        height: { xs: 70, sm: 76 },
        px: { xs: 0.75, sm: 1.25 },
        py: 0.75,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        border: 1,
        borderColor: mine ? "primary.main" : "divider",
        borderRadius: side === "top" ? "14px 14px 3px 3px" : "3px 3px 14px 14px",
        bgcolor: team ? "background.paper" : "action.hover",
        ...(mine ? { boxShadow: `inset 0 0 0 1px ${(t.vars ?? t).palette.primary.main}` } : {}),
      })}
    >
      {!slot ? (
        <Typography color="text.secondary" sx={{ m: "auto", fontSize: "0.8rem", fontWeight: 700 }}>
          BYE
        </Typography>
      ) : !team ? (
        <>
          <Box
            aria-hidden
            sx={{ width: 26, height: 26, borderRadius: "50%", border: 1, borderColor: LINE, flexShrink: 0 }}
          />
          <Typography color="text.secondary" sx={{ fontSize: "0.66rem", lineHeight: 1.15 }}>
            {"label" in slot ? slot.label : "TBD"}
          </Typography>
        </>
      ) : (
        <>
          <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
            <Box sx={{ position: "relative", flexShrink: 0 }}>
              <ManagerAvatar name={team.manager} size={30} />
              <Box
                component="span"
                aria-label={`Seed ${team.seed}`}
                sx={{
                  position: "absolute",
                  right: -7,
                  bottom: -4,
                  minWidth: 17,
                  height: 17,
                  px: 0.25,
                  borderRadius: 9,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.68rem",
                  fontWeight: 700,
                  color: "text.primary",
                  bgcolor: "background.paper",
                }}
              >
                {team.seed}
              </Box>
            </Box>
            {score !== undefined && (
              <Box sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums", lineHeight: 1.15 }}>
                <Typography
                  component="span"
                  sx={{
                    display: "block",
                    fontSize: { xs: "0.8rem", sm: "0.92rem" },
                    lineHeight: 1.2,
                    fontWeight: lost ? 500 : 700,
                    color: lost ? "text.secondary" : "text.primary",
                  }}
                >
                  {live && (
                    <Box
                      component="span"
                      role="img"
                      aria-label="Live"
                      sx={{
                        display: "inline-block",
                        width: 6,
                        height: 6,
                        mr: 0.5,
                        borderRadius: "50%",
                        bgcolor: "error.main",
                        verticalAlign: "middle",
                      }}
                    />
                  )}
                  {score}
                </Typography>
                {proj !== undefined && (
                  <Typography
                    component="span"
                    sx={{
                      display: "block",
                      fontSize: { xs: "0.8rem", sm: "0.88rem" },
                      fontWeight: 600,
                      lineHeight: 1.25,
                      color: "text.primary",
                    }}
                  >
                    {/* Beside the photo there's no room for the word on a phone; the line at the top says what it is. */}
                    <Box
                      component="span"
                      sx={{ display: { xs: "none", sm: "inline" }, mr: 0.5, fontWeight: 400, color: "text.secondary" }}
                    >
                      proj
                    </Box>
                    {proj.toFixed(2)}
                  </Typography>
                )}
                {tag && (
                  <Typography
                    component="span"
                    sx={{
                      display: "block",
                      fontSize: "0.64rem",
                      fontWeight: 700,
                      lineHeight: 1.3,
                      color: won ? "success.main" : "text.secondary",
                    }}
                  >
                    {tag}
                  </Typography>
                )}
              </Box>
            )}
          </Stack>
          <Typography
            noWrap
            sx={{
              fontSize: { xs: "0.78rem", sm: "0.88rem" },
              lineHeight: 1.2,
              fontWeight: mine || won ? 700 : 500,
              color: mine ? "primary.main" : lost ? "text.secondary" : "text.primary",
            }}
          >
            {team.manager}
          </Typography>
        </>
      )}
    </Box>
  );
}

/** Both halves of a game, which open its matchup once there's one to see. */
function Game({
  game,
  week,
  seeded,
  current,
  tags,
}: {
  game: BracketGame;
  week: number;
  seeded: SeededTeam[];
  /** The week being played: it and earlier ones have a matchup to open. */
  current: number;
  /** What the winner and the loser get, once it's over. */
  tags?: [string, string];
}) {
  const open = useOpenMatchup();
  const scoreOf = useTeamScore();
  const projectionOf = useTeamProjection();
  const names = game.slots.map((s) => seeded.find((t) => t.seed === seedOf(s))?.manager);
  const w = winnerIndex(game);
  const [a, b] = names;
  const both = !!a && !!b;
  const projections = names.map((m) => (m ? projectionOf(week, m) : null));
  const points = names.map((m) => (m ? scoreOf(week, m).points : null));
  const left = projections.some((p) => p && p.gamesLeft > 0);
  const live = !game.scores && both && left && points.some((p) => p !== null);
  const tiles = ([0, 1] as const).map((i) => (
    <Tile
      key={i}
      slot={game.slots[i]}
      seeded={seeded}
      side={i === 0 ? "top" : "bottom"}
      score={game.scores ? game.scores[i].toFixed(2) : week === current ? (points[i]?.toFixed(2) ?? "–") : undefined}
      proj={game.scores ? undefined : projections[i]?.total}
      live={live && points[i] !== null}
      won={w === i}
      lost={w !== null && w !== i}
      tag={w === null ? undefined : tags?.[w === i ? 0 : 1]}
    />
  ));
  // The column is spelled out because a button centers what's in it, which shrank the game to its text.
  const sx = {
    width: "100%",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    alignItems: "stretch",
    gap: "3px",
  } as const;
  if (!both || week > current)
    return (
      <Box data-testid="tree-game" sx={sx}>
        {tiles}
      </Box>
    );
  return (
    <ButtonBase
      data-testid="tree-game"
      onClick={() => open(week, a, b)}
      aria-label={`Open ${a} vs. ${b}, Week ${week}`}
      sx={{
        ...sx,
        textAlign: "left",
        font: "inherit",
        borderRadius: "14px",
        "&:hover": { filter: "brightness(0.96)" },
      }}
    >
      {tiles}
    </ButtonBase>
  );
}

const GameTitle = ({ children }: { children: ReactNode }) => (
  <Typography
    component="h4"
    sx={{
      textAlign: "center",
      fontWeight: 700,
      fontSize: { xs: "0.82rem", sm: "0.95rem" },
      lineHeight: 1.25,
      py: 0.75,
    }}
  >
    {children}
  </Typography>
);

const columns = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  columnGap: { xs: `${GAP.xs}px`, sm: `${GAP.sm}px` },
};

/** One bracket: its rounds, then its games for a place. */
function Tree({
  bracket,
  seeded,
  label,
  finalTitle,
  finalTags,
  reseeds,
  selected,
  current,
}: {
  bracket: PostseasonBracket;
  seeded: SeededTeam[];
  label: string;
  finalTitle: string;
  finalTags: [string, string];
  reseeds?: boolean;
  /** The week picked at the top, which stands out. */
  selected: number;
  current: number;
}) {
  const [first, second, last] = bracket.rounds;
  const dim = (week: number) => ({ opacity: week === selected ? 1 : 0.72, transition: "opacity 160ms" });
  const placement = [...(bracket.placement ?? [])].sort((a, b) => a.place - b.place);
  return (
    <Box component="section" aria-label={label} sx={{ maxWidth: 900, mx: "auto" }}>
      <Box sx={{ ...columns, mb: 1.5 }}>
        {[first, second, last].map((r, i) => (
          <Box
            key={r.week}
            sx={{ textAlign: "center", color: r.week === selected ? "text.primary" : "text.secondary" }}
          >
            <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.76rem", sm: "0.85rem" }, lineHeight: 1.3 }}>
              {i === 2 ? "FINALS" : `ROUND ${i + 1}`}
            </Typography>
            {i === 1 && reseeds && (
              <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.72rem", sm: "0.8rem" }, lineHeight: 1.3 }}>
                Re-seed
              </Typography>
            )}
            <Typography
              sx={{
                fontSize: { xs: "0.72rem", sm: "0.8rem" },
                lineHeight: 1.3,
                fontWeight: r.week === selected ? 700 : 400,
              }}
            >
              (Week {r.week})
            </Typography>
          </Box>
        ))}
      </Box>

      <Box sx={columns}>
        <Stack spacing={2.5} sx={dim(first.week)}>
          {roundOne(bracket).map((r) =>
            "bye" in r ? (
              <Box key={`bye-${r.bye}`} data-testid="tree-bye" sx={{ display: "grid", gap: "3px" }}>
                <Tile slot={{ seed: r.bye }} seeded={seeded} side="top" />
                <Tile seeded={seeded} side="bottom" />
              </Box>
            ) : (
              <Game
                key={r.game.slots.map(seedOf).join("-")}
                game={r.game}
                week={first.week}
                seeded={seeded}
                current={current}
              />
            ),
          )}
        </Stack>
        <Box sx={{ display: "flex", flexDirection: "column", ...dim(second.week) }}>
          {second.games.map((g, i) => (
            <Box key={i} sx={{ flex: 1, display: "flex", alignItems: "center" }}>
              <Game game={g} week={second.week} seeded={seeded} current={current} />
            </Box>
          ))}
        </Box>
        {/* The semifinals sit a quarter of the way in from each end, so their line runs between those points. */}
        <Box sx={{ position: "relative", display: "flex", alignItems: "center", ...dim(last.week) }}>
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              top: "25%",
              bottom: "25%",
              left: { xs: `-${GAP.xs}px`, sm: `-${GAP.sm}px` },
              right: "50%",
              border: 3,
              borderLeft: 0,
              borderColor: LINE,
              borderRadius: "0 16px 16px 0",
            }}
          />
          {/* Over the line, so it stops at the title and starts again under the game. */}
          <Box sx={{ position: "relative", width: "100%", bgcolor: "background.default" }}>
            <GameTitle>{finalTitle}</GameTitle>
            <Game game={last.games[0]} week={last.week} seeded={seeded} current={current} tags={finalTags} />
          </Box>
        </Box>
      </Box>

      {placement.length > 0 && (
        <Box sx={{ ...columns, mt: 3, alignItems: "start" }}>
          {placement.map((g) => (
            <Box
              key={g.place}
              data-testid="tree-placement"
              sx={{
                gridColumn: [first, second, last].findIndex((r) => r.week === g.week) + 1,
                gridRow: 1,
                ...dim(g.week),
              }}
            >
              <GameTitle>{ordinal(g.place)} Place</GameTitle>
              <Game
                game={g}
                week={g.week}
                seeded={seeded}
                current={current}
                tags={[ordinal(g.place), ordinal(g.place + 1)]}
              />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

/** Both brackets, with the week to look at picked at the top. The Toilet Bowl folds away. */
export default function PlayoffTree({
  state,
  brackets,
  playoffRules,
  toiletRules,
  toiletRef,
}: {
  state: BetaState;
  brackets: BetaBracketData;
  playoffRules: ReactNode;
  toiletRules: ReactNode;
  /** Where the Toilet Bowl starts, for opening the page there. */
  toiletRef?: Ref<HTMLDivElement>;
}) {
  const { seeded, playoffs, toiletbowl } = brackets;
  const weeks = playoffs.rounds.map((r) => r.week);
  const [from, to] = [weeks[0], weeks[weeks.length - 1]];
  const [picked, setPicked] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  const selected = picked ?? Math.min(to, Math.max(from, state.week));
  const shared = { seeded, selected, current: state.week };
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "flex-end", mb: 1 }}>
        <Typography color="text.secondary" sx={{ mr: "auto", fontSize: "0.8rem", lineHeight: 1.3 }}>
          Score on top, projection below
        </Typography>
        <IconButton aria-label="Earlier week" disabled={selected <= from} onClick={() => setPicked(selected - 1)}>
          <ChevronLeftIcon />
        </IconButton>
        <Typography aria-live="polite" sx={{ fontWeight: 700, minWidth: 72, textAlign: "center" }}>
          Week {selected}
        </Typography>
        <IconButton aria-label="Later week" disabled={selected >= to} onClick={() => setPicked(selected + 1)}>
          <ChevronRightIcon />
        </IconButton>
      </Stack>
      <Tree
        {...shared}
        bracket={playoffs}
        label="Playoff bracket"
        finalTitle="🏆 Championship"
        finalTags={["Champion", "2nd"]}
        reseeds
      />
      <Box sx={{ mt: 2 }}>{playoffRules}</Box>

      <Box ref={toiletRef} sx={{ mt: 3 }} />
      <ButtonBase
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        sx={{ mb: 1, py: 1, pr: 1.5, gap: 1, borderRadius: 1, font: "inherit" }}
      >
        <ExpandMoreIcon sx={{ transform: open ? "none" : "rotate(-90deg)", transition: "transform 160ms" }} />
        <Typography component="h3" sx={{ fontSize: "1.15rem", fontWeight: 600 }}>
          Toilet Bowl
        </Typography>
      </ButtonBase>
      <Collapse in={open}>
        <Tree
          {...shared}
          bracket={toiletbowl}
          label="Toilet Bowl bracket"
          finalTitle="💩 Last Place"
          finalTags={["11th", "12th"]}
          reseeds
        />
        <Box sx={{ mt: 2 }}>{toiletRules}</Box>
      </Collapse>
    </Box>
  );
}
