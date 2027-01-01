"use client";

import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import type { LiveScores, OpenGame } from "@/components/BracketView";
import type { Final } from "./finals";
import { useStatus } from "./data";
import { StatusTag } from "./parts";
import { DISPLAY, Face, FxStyles, LookFx, lookOf, stakesOf, type Look } from "./look";

// The top of the bracket page while the finals are on: a fight poster for each game, what's at stake, and a way in.

interface Props {
  champ: Final | null;
  toilet: Final | null;
  motw?: Final | null;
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

const doneText = (f: Final) =>
  f.kind === "champ" ? `${f.decided} wins it all` : f.kind === "toilet" ? `${f.decided} runs the drunk combine` : `${f.decided} moves on`;

function Poster({ final, look, live, onOpen, weekLabel, alone }: { alone: boolean; final: Final; look: Look; live?: LiveScores; onOpen: OpenGame; weekLabel: (w: number) => string }) {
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
        // A poster on its own has a phone's whole width.
        aspectRatio: { xs: alone ? "1 / 1.1" : "3 / 4.9", sm: "4 / 5" },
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
                ...(final.decided && (final.kind === "toilet" ? final.decided === t.manager : final.decided !== t.manager)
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
          {final.decided ? doneText(final) : stakesOf(final)[0]}
        </Typography>
      </Box>
    </ButtonBase>
  );
}

export default function FinalsBanner({ champ, toilet, motw, live, onOpen, weekLabel }: Props) {
  const games = [champ, toilet, motw].filter((f): f is Final => !!f);
  if (!games.length) return null;
  return (
    <Box className="ffn-motion" sx={{ mb: 3 }} data-testid="finals-banner">
      <FxStyles />
      <Box
        sx={{
          display: "grid",
          gap: { xs: 1.25, sm: 2 },
          gridTemplateColumns: games.length > 1 ? "1fr 1fr" : { xs: "1fr", sm: "minmax(0, 420px)" },
          justifyContent: "center",
        }}
      >
        {games.map((f) => (
          <Poster key={f.kind} final={f} look={lookOf(f)} live={live} onOpen={onOpen} weekLabel={weekLabel} alone={games.length === 1} />
        ))}
      </Box>
    </Box>
  );
}
