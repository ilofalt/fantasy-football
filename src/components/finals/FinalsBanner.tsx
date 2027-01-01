"use client";

import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { LiveScores, OpenGame } from "@/components/BracketView";
import type { Final } from "./finals";
import { useKickoff, useNow, countdown, useStatus } from "./data";
import { Finalist, StatusTag } from "./parts";
import { DISPLAY, Face, FxStyles, LookFx, linesOf, lookOf, recordOf, stakesOf, type Look } from "./look";
import { usePicks, type Picks } from "./picks";

// The top of the bracket page while the finals are on: both games, what's at stake, and a way in.

interface Props {
  champ: Final | null;
  toilet: Final | null;
  live?: LiveScores;
  onOpen: OpenGame;
  weekLabel: (week: number) => string;
}

/** A game's points: final, live, or none yet. */
function pointsOf(final: Final, live: LiveScores | undefined): [number, number] | null {
  if (final.scores) return final.scores;
  if (!live || live.week !== final.week) return null;
  const [a, b] = final.teams.map((t) => live.teams[t.manager]?.points);
  return a === undefined || b === undefined ? null : [a, b];
}

function Side({
  final,
  i,
  pts,
  look,
  size,
  align,
}: {
  final: Final;
  i: 0 | 1;
  pts: [number, number] | null;
  look: Look;
  size: number;
  align: "left" | "right";
}) {
  const t = final.teams[i];
  const lead = pts && pts[i] > pts[1 - i];
  return (
    <Stack
      direction={align === "left" ? "row" : "row-reverse"}
      spacing={1.25}
      sx={{ alignItems: "center", minWidth: 0, flex: 1 }}
    >
      <Finalist final={final} manager={t.manager} size={size} look={look} />
      <Box sx={{ minWidth: 0, textAlign: align }}>
        <Typography
          noWrap
          sx={{ fontFamily: look.font, fontWeight: 700, fontSize: { xs: "1.05rem", sm: "1.2rem" }, lineHeight: 1.1, color: look.ink }}
        >
          {t.manager}
        </Typography>
        <Typography sx={{ fontSize: "0.72rem", color: look.soft, fontVariantNumeric: "tabular-nums" }} noWrap>
          {t.wins + t.losses ? `${recordOf(t)} · ` : ""}
          {t.seed} seed
        </Typography>
        {pts && (
          <Typography
            sx={{
              fontFamily: DISPLAY,
              fontWeight: 700,
              fontSize: { xs: "1.3rem", sm: "1.5rem" },
              lineHeight: 1.1,
              fontVariantNumeric: "tabular-nums",
              color: lead ? look.accent : look.ink,
            }}
          >
            {pts[i].toFixed(2)}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

// --- Face-off cards ---------------------------------------------------------------------------------------

function FaceoffCard({ final, look, live, onOpen }: { final: Final; look: Look; live?: LiveScores; onOpen: OpenGame }) {
  const status = useStatus(final);
  const pts = pointsOf(final, live);
  const [win] = stakesOf(final);
  const [a, b] = final.teams;
  return (
    <ButtonBase
      onClick={() => onOpen(final.week, a.manager, b.manager)}
      aria-label={`Open ${look.title}: ${a.manager} vs. ${b.manager}`}
      sx={{
        display: "block",
        width: "100%",
        textAlign: "left",
        position: "relative",
        overflow: "hidden",
        borderRadius: 2,
        background: look.bg,
        color: look.ink,
        border: `2px solid ${look.accent}`,
        boxShadow: `0 8px 24px ${look.accent}33`,
        p: { xs: 1.5, sm: 2 },
        transition: "transform 150ms",
        "&:hover": { transform: "translateY(-2px)" },
      }}
    >
      <LookFx look={look} />
      <Stack direction="row" sx={{ position: "relative", justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
        <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: look.soft }}>
          {look.kicker}
        </Typography>
        <StatusTag status={status} look={look} />
      </Stack>
      <Typography
        sx={{
          position: "relative",
          fontFamily: look.font,
          fontWeight: 700,
          fontSize: { xs: "1.6rem", sm: "2rem" },
          lineHeight: 1.05,
          textTransform: "uppercase",
          color: look.accent,
          mb: 1.5,
          textShadow: "0 2px 0 rgba(0,0,0,.25)",
        }}
      >
        {look.icon} {look.title}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ position: "relative", alignItems: "center" }}>
        <Side final={final} i={0} pts={pts} look={look} size={56} align="left" />
        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, color: look.accent, fontSize: "1.1rem", flexShrink: 0 }}>
          VS
        </Typography>
        <Side final={final} i={1} pts={pts} look={look} size={56} align="right" />
      </Stack>
      <Typography
        sx={{
          position: "relative",
          mt: 1.5,
          pt: 1,
          borderTop: `1px solid ${look.accent}55`,
          fontSize: "0.8rem",
          fontWeight: 600,
          color: look.ink,
        }}
      >
        {final.decided
          ? final.kind === "champ"
            ? `👑 ${final.decided}: ${win.replace(/^Winner: /, "")}`
            : `🚽 ${final.decided} runs the drunk NFL combine`
          : win}
      </Typography>
    </ButtonBase>
  );
}

// --- TV marquee -------------------------------------------------------------------------------------------

function MarqueeRow({ final, look, live, onOpen }: { final: Final; look: Look; live?: LiveScores; onOpen: OpenGame }) {
  const status = useStatus(final);
  const pts = pointsOf(final, live);
  const [a, b] = final.teams;
  return (
    <ButtonBase
      onClick={() => onOpen(final.week, a.manager, b.manager)}
      aria-label={`Open ${look.title}: ${a.manager} vs. ${b.manager}`}
      sx={{
        display: "block",
        width: "100%",
        textAlign: "left",
        position: "relative",
        overflow: "hidden",
        background: look.bg,
        color: look.ink,
        borderLeft: `6px solid ${look.accent}`,
        px: { xs: 1.25, sm: 2 },
        py: 1.25,
      }}
    >
      <LookFx look={look} dense />
      <Stack direction="row" sx={{ position: "relative", justifyContent: "space-between", alignItems: "center", mb: 0.75 }}>
        <Typography sx={{ fontFamily: look.font, fontWeight: 700, textTransform: "uppercase", color: look.accent, letterSpacing: ".04em" }}>
          {look.icon} {look.title}
        </Typography>
        <StatusTag status={status} look={look} />
      </Stack>
      <Stack direction="row" spacing={1} sx={{ position: "relative", alignItems: "center" }}>
        <Side final={final} i={0} pts={pts} look={look} size={40} align="left" />
        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, color: look.accent, flexShrink: 0 }}>VS</Typography>
        <Side final={final} i={1} pts={pts} look={look} size={40} align="right" />
      </Stack>
    </ButtonBase>
  );
}

function Marquee({ games, live, onOpen, picks, weekLabel }: { games: Final[]; live?: LiveScores; onOpen: OpenGame; picks: Picks; weekLabel: (w: number) => string }) {
  // The ticker: what's at stake and a line on each finalist, twice over so it scrolls without a seam.
  const bits = games.flatMap((f) => [
    ...f.teams.map((t) => `${t.manager}: ${f.kind === "champ" ? linesOf(t.manager).hype : linesOf(t.manager).roast}`),
    f.kind === "champ"
      ? stakesOf(f)[0]
      : `Loser of ${f.teams[0].manager} vs ${f.teams[1].manager} runs the drunk NFL combine`,
  ]);
  const text = bits.map((b) => b.toUpperCase()).join("   ★   ") + "   ★   ";
  return (
    <Box sx={{ borderRadius: 2, overflow: "hidden", bgcolor: "#07090f", color: "#fff", border: "1px solid #222" }}>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", px: { xs: 1.25, sm: 2 }, py: 1 }}>
        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.2rem", sm: "1.5rem" }, letterSpacing: ".04em" }}>
          CHAMPIONSHIP WEEKEND
        </Typography>
        <Typography sx={{ fontSize: "0.75rem", color: "#9aa3b5", fontWeight: 700, textTransform: "uppercase" }}>
          {weekLabel(games[0].week)}
        </Typography>
      </Stack>
      <Box sx={{ display: "grid", gap: "2px", bgcolor: "#000" }}>
        {games.map((f) => (
          <MarqueeRow key={f.kind} final={f} look={lookOf(f, picks)} live={live} onOpen={onOpen} />
        ))}
      </Box>
      <Box sx={{ overflow: "hidden", bgcolor: "#f5c542", color: "#111", py: 0.5 }}>
        <Box
          sx={{
            display: "inline-block",
            whiteSpace: "nowrap",
            fontWeight: 700,
            fontSize: "0.78rem",
            letterSpacing: ".04em",
            animation: `ffnTicker ${Math.max(18, text.length / 5)}s linear infinite`,
          }}
        >
          {text}
          {text}
        </Box>
      </Box>
    </Box>
  );
}

// --- Fight posters ----------------------------------------------------------------------------------------

function Poster({ final, look, live, onOpen, weekLabel }: { final: Final; look: Look; live?: LiveScores; onOpen: OpenGame; weekLabel: (w: number) => string }) {
  const status = useStatus(final);
  const pts = pointsOf(final, live);
  const [a, b] = final.teams;
  const name = { fontFamily: look.font, fontWeight: 700, lineHeight: 0.92, textTransform: "uppercase", color: look.ink, fontSize: { xs: "1.3rem", sm: "2.6rem" } } as const;
  return (
    <ButtonBase
      onClick={() => onOpen(final.week, a.manager, b.manager)}
      aria-label={`Open ${look.title}: ${a.manager} vs. ${b.manager}`}
      sx={{
        display: "block",
        width: "100%",
        textAlign: "center",
        position: "relative",
        overflow: "hidden",
        borderRadius: 1,
        background: look.bg,
        color: look.ink,
        border: `3px solid ${look.accent}`,
        aspectRatio: { xs: "3 / 4.9", sm: "4 / 5" },
        maxHeight: 520,
      }}
    >
      <LookFx look={look} />
      {/* The two pictures across the top half, fading into the poster. */}
      <Box sx={{ position: "absolute", left: 0, right: 0, top: 0, height: { xs: "54%", sm: "56%" }, display: "flex" }}>
        {[a, b].map((t) => (
          <Box key={t.manager} sx={{ position: "relative", flex: 1 }}>
            <Face
              manager={t.manager}
              scene="poster"
              sx={{
                position: "absolute",
                inset: 0,
                fontSize: "3rem",
                ...(final.decided && (final.kind === "champ" ? final.decided !== t.manager : final.decided === t.manager)
                  ? { filter: "grayscale(1)" }
                  : {}),
              }}
            />
          </Box>
        ))}
        <Box sx={{ position: "absolute", inset: 0, background: `linear-gradient(180deg, transparent 40%, ${look.accent}00 60%), linear-gradient(180deg, transparent 55%, rgba(0,0,0,.85))` }} />
      </Box>
      {/* On a phone the poster is narrow: only the status, smaller, so the faces stay clear. */}
      <Box sx={{ position: "absolute", top: { xs: 5, sm: 8 }, left: { xs: 5, sm: 8 }, right: { xs: 5, sm: 8 }, display: "flex", justifyContent: { xs: "flex-end", sm: "space-between" }, "& > :last-child": { transform: { xs: "scale(.8)", sm: "none" }, transformOrigin: "top right" } }}>
        <Typography sx={{ display: { xs: "none", sm: "block" }, fontSize: "0.65rem", fontWeight: 700, letterSpacing: ".14em", textTransform: "uppercase", color: "#fff", textShadow: "0 1px 3px #000" }}>
          {look.kicker}
        </Typography>
        <StatusTag status={status} look={look} />
      </Box>
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, top: { xs: "52%", sm: "50%" }, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", pb: { xs: 1, sm: 2 }, px: 1 }}>
        <Typography sx={name}>{a.manager}</Typography>
        <Typography sx={{ fontFamily: DISPLAY, fontWeight: 700, color: look.accent, fontSize: { xs: "1rem", sm: "1.4rem" }, my: 0.25 }}>
          {pts ? `${pts[0].toFixed(1)} – ${pts[1].toFixed(1)}` : "VS"}
        </Typography>
        <Typography sx={name}>{b.manager}</Typography>
        <Typography sx={{ mt: { xs: 0.75, sm: 1.25 }, px: 1, py: 0.25, bgcolor: look.accent, color: "#111", fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "0.66rem", sm: "0.95rem" }, textTransform: "uppercase", letterSpacing: ".06em" }}>
          {look.icon} {look.title}
          <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}> · {weekLabel(final.week)}</Box>
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: { xs: "0.62rem", sm: "0.75rem" }, color: look.soft, textTransform: "uppercase", letterSpacing: ".06em" }}>
          {final.decided ? (final.kind === "champ" ? `${final.decided} wins it all` : `${final.decided} runs the drunk combine`) : stakesOf(final)[0]}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

// --- Countdown ----------------------------------------------------------------------------------------------

function CountdownHero({ games, live, onOpen, picks, weekLabel }: { games: Final[]; live?: LiveScores; onOpen: OpenGame; picks: Picks; weekLabel: (w: number) => string }) {
  const kickA = useKickoff(games[0]);
  const kickB = useKickoff(games[1] ?? games[0]);
  const now = useNow(1000);
  const kick = [kickA, kickB].filter((k): k is number => k !== null);
  const first = kick.length ? Math.min(...kick) : null;
  const over = games.every((g) => g.decided);
  const big = over ? "It's over" : first === null ? weekLabel(games[0].week) : first > now ? countdown(first - now) : "Live now";
  return (
    <Box sx={{ borderRadius: 2, overflow: "hidden", bgcolor: "#05060a", color: "#fff", border: "1px solid #222" }}>
      <Box sx={{ position: "relative", textAlign: "center", py: { xs: 2, sm: 3 }, px: 2, background: "radial-gradient(80% 120% at 50% 0%, #2a2a40, #05060a 70%)" }}>
        <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, letterSpacing: ".2em", color: "#9aa3b5", textTransform: "uppercase" }}>
          {over ? "The finals are in" : first !== null && first > now ? "Championship weekend kicks off in" : "Championship weekend"}
        </Typography>
        <Typography
          sx={{
            fontFamily: DISPLAY,
            fontWeight: 700,
            fontSize: { xs: "2.6rem", sm: "4rem" },
            lineHeight: 1.05,
            fontVariantNumeric: "tabular-nums",
            letterSpacing: ".02em",
            background: "linear-gradient(180deg, #fff, #f5c542)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            textTransform: "uppercase",
          }}
        >
          {big}
        </Typography>
      </Box>
      <Box sx={{ display: "grid", gap: "2px", bgcolor: "#000" }}>
        {games.map((f) => (
          <MarqueeRow key={f.kind} final={f} look={lookOf(f, picks)} live={live} onOpen={onOpen} />
        ))}
      </Box>
    </Box>
  );
}

export default function FinalsBanner({ champ, toilet, live, onOpen, weekLabel }: Props) {
  const picks = usePicks();
  const games = [champ, toilet].filter((f): f is Final => !!f);
  if (picks.banner === "none" || !games.length) return null;
  const grid = { display: "grid", gap: { xs: 1.25, sm: 2 }, gridTemplateColumns: { xs: "1fr", sm: games.length > 1 ? "1fr 1fr" : "1fr" } };
  return (
    <Box className="ffn-motion" sx={{ mb: 3 }} data-testid="finals-banner">
      <FxStyles />
      {picks.banner === "faceoff" && (
        <Box sx={grid}>
          {games.map((f) => (
            <FaceoffCard key={f.kind} final={f} look={lookOf(f, picks)} live={live} onOpen={onOpen} />
          ))}
        </Box>
      )}
      {picks.banner === "marquee" && <Marquee games={games} live={live} onOpen={onOpen} picks={picks} weekLabel={weekLabel} />}
      {picks.banner === "posters" && (
        <Box sx={{ ...grid, gridTemplateColumns: games.length > 1 ? "1fr 1fr" : { xs: "1fr", sm: "minmax(0, 420px)" }, justifyContent: "center" }}>
          {games.map((f) => (
            <Poster key={f.kind} final={f} look={lookOf(f, picks)} live={live} onOpen={onOpen} weekLabel={weekLabel} />
          ))}
        </Box>
      )}
      {picks.banner === "countdown" && <CountdownHero games={games} live={live} onOpen={onOpen} picks={picks} weekLabel={weekLabel} />}
    </Box>
  );
}
