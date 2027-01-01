"use client";

import type { ComponentProps, ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import BracketView from "@/components/BracketView";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, LookFx, lookOf, type Look } from "./look";
import { usePicks, type Picks } from "./picks";

// A bracket with its final dressed up (loaded only once a final is set): the final's card in the final's
// colors, the lines into it lit, and the box at the end (the champion, or who lost the Toilet Bowl).

/** The MUI colors a card uses, pointed at the look's, so the card's own text and lines follow it. */
const themed = (look: Look) => ({
  "--mui-palette-text-primary": look.ink,
  "--mui-palette-text-secondary": look.soft,
  "--mui-palette-divider": `${look.accent}66`,
  "--mui-palette-background-paper": "transparent",
  "--mui-palette-action-hover": "rgba(0,0,0,.18)",
  color: look.ink,
});

function FinalFrame({
  final,
  look,
  variant,
  children,
}: {
  final: Final;
  look: Look;
  variant: Exclude<Picks["finalCard"], "none">;
  children: ReactNode;
}) {
  const header = {
    // The card's title bar.
    "& [data-testid=bracket-game] > div:first-of-type": {
      background: look.bg,
      color: look.ink,
      borderColor: `${look.accent}88`,
      "& > span:first-of-type::before": { content: `"${look.icon} "` },
    },
  };
  if (variant === "glow")
    return (
      <Box
        sx={{
          width: "100%",
          "--acc": look.accent,
          ...header,
          "& [data-testid=bracket-game]": {
            borderColor: look.accent,
            animation: "ffnGlow 2.4s ease-in-out infinite",
          },
        }}
      >
        {children}
      </Box>
    );
  if (variant === "big")
    return (
      <Box sx={{ width: "100%", position: "relative" }}>
        <Box
          sx={{
            ...themed(look),
            "& [data-testid=bracket-game]": {
              position: "relative",
              background: look.bg,
              borderColor: look.accent,
              borderWidth: 2,
              boxShadow: `0 6px 18px ${look.accent}40`,
            },
            "& [data-testid=bracket-game] > div:first-of-type": {
              color: look.accent,
              "& > span:first-of-type::before": { content: `"${look.icon} "` },
            },
          }}
        >
          {children}
        </Box>
        {/* Both pictures on the card's corner, over it, so the card stays where the lines meet it. */}
        <Box
          aria-hidden
          sx={{ position: "absolute", top: -14, right: 8, display: "flex", alignItems: "center", gap: 0.25, zIndex: 1 }}
        >
          {final.teams.map((t, i) => (
            <Box key={t.manager} sx={{ display: "flex", alignItems: "center" }}>
              {i === 1 && (
                <Box
                  component="span"
                  sx={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 11, color: look.accent, mx: 0.25 }}
                >
                  VS
                </Box>
              )}
              <Face
                manager={t.manager}
                sx={{ width: 28, height: 28, borderRadius: "50%", border: `2px solid ${look.accent}`, fontSize: 12 }}
              />
            </Box>
          ))}
        </Box>
      </Box>
    );
  // Spotlight: a pool of the final's color behind its card.
  return (
    <Box sx={{ width: "100%", position: "relative", ...header }}>
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: -18,
          borderRadius: 4,
          background: `radial-gradient(closest-side, ${look.accent}55, transparent)`,
          animation: "ffnPulse 2.6s ease-in-out infinite",
          pointerEvents: "none",
        }}
      />
      <Box sx={{ position: "relative", "& [data-testid=bracket-game]": { borderColor: look.accent, boxShadow: 6 } }}>
        {children}
      </Box>
    </Box>
  );
}

function EndFx({
  final,
  look,
  variant,
  label,
  weekLabel,
}: {
  final: Final;
  look: Look;
  variant: Exclude<Picks["endBox"], "none">;
  label: string;
  weekLabel: (week: number) => string;
}) {
  const champ = final.kind === "champ";
  const who = final.decided;
  // A golden toilet for the Toilet Bowl.
  const icon = champ ? "🏆" : "🚽";
  const iconSx = champ ? {} : { filter: "sepia(1) saturate(5) hue-rotate(-8deg) brightness(1.15)" };
  const name = (
    <Typography sx={{ fontFamily: look.font, fontWeight: 700, fontSize: "1.2rem", lineHeight: 1.15, color: look.ink }}>
      {who}
    </Typography>
  );
  const under = (
    <Typography sx={{ fontSize: "0.72rem", color: look.soft, textTransform: "uppercase", letterSpacing: ".05em" }}>
      {who ? (champ ? label : "Lost the Toilet Bowl") : `Decided ${weekLabel(final.week)}`}
    </Typography>
  );
  return (
    <Box
      className="ffn-motion"
      sx={{
        width: "100%",
        position: "relative",
        overflow: "hidden",
        textAlign: "center",
        py: 2,
        px: 1,
        borderRadius: 1,
        border: 2,
        borderColor: look.accent,
        background: look.bg,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.5,
      }}
    >
      {variant === "shimmer" && <LookFx look={{ ...look, fx: "shimmer" }} />}
      {variant === "shimmer" && !champ && (
        <Box aria-hidden sx={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          {[18, 46, 77].map((x, i) => (
            <Box
              key={x}
              sx={{
                position: "absolute",
                top: 0,
                left: `${x}%`,
                width: 6,
                height: 18 + i * 6,
                borderRadius: "0 0 6px 6px",
                bgcolor: "#6b3f17",
                transformOrigin: "50% 0",
                animation: `ffnDrip ${2.4 + i * 0.5}s ease-in infinite`,
                animationDelay: `${i * 0.7}s`,
              }}
            />
          ))}
        </Box>
      )}
      <Box sx={{ position: "relative", perspective: 400, fontSize: 40, lineHeight: 1.1 }}>
        {variant === "mystery" && !who ? (
          <Box sx={{ fontFamily: DISPLAY, fontWeight: 700, color: look.accent, animation: "ffnPulse 1.4s ease-in-out infinite" }}>
            ?
          </Box>
        ) : (
          <Box
            component="span"
            sx={{
              display: "inline-block",
              ...iconSx,
              ...(variant === "spin" ? { animation: `ffnSpinY ${who ? 6 : 3}s linear infinite` } : {}),
            }}
          >
            {who && champ ? "👑" : icon}
          </Box>
        )}
      </Box>
      <Box sx={{ position: "relative", minHeight: "1.4rem" }}>
        {who ? (
          name
        ) : variant === "mystery" ? (
          // The two names trade places until it's decided.
          <Box sx={{ position: "relative", width: 120, height: "1.4rem" }}>
            {final.teams.map((t, i) => (
              <Typography
                key={t.manager}
                sx={{
                  position: "absolute",
                  inset: 0,
                  fontFamily: look.font,
                  fontWeight: 700,
                  fontSize: "1.1rem",
                  color: look.ink,
                  animation: `${i ? "ffnSwapB" : "ffnSwap"} 2.4s ease-in-out infinite`,
                }}
              >
                {t.manager}?
              </Typography>
            ))}
          </Box>
        ) : (
          <Typography sx={{ fontFamily: look.font, fontWeight: 700, fontSize: "1.1rem", color: look.ink }}>
            {final.teams[0].manager} or {final.teams[1].manager}
          </Typography>
        )}
      </Box>
      <Box sx={{ position: "relative" }}>{under}</Box>
    </Box>
  );
}

export default function FinalsBracket({ final, ...props }: ComponentProps<typeof BracketView> & { final: Final }) {
  const picks = usePicks();
  const look = lookOf(final, picks);
  const rounds = props.bracket.rounds;
  const fw = final.week;
  const before = rounds[rounds.length - 2]?.week;
  const lit = picks.finalCard === "glow" || picks.finalCard === "spotlight";
  const round = (week: number | undefined) => `[data-testid=bracket-round][data-week="${week}"]`;
  const sx = {
    // The lines from the last round into the final, and on to the end box, in the final's color.
    ...(lit && before !== undefined
      ? {
          [`${round(before)} > div > div::after, ${round(fw)} > div > div::before, ${round(fw)} > div > div::after`]: {
            borderColor: look.accent,
          },
          [`${round(before)} > div > div[aria-hidden]`]: { borderColor: look.accent },
        }
      : {}),
    // Everything but the final, faded back.
    ...(picks.finalCard === "spotlight"
      ? {
          [`[data-testid=bracket-round]:not([data-week="${fw}"]) [data-testid=bracket-game], [data-testid=placement-game], [data-testid=bye-team]`]:
            { opacity: 0.45, filter: "grayscale(.6)" },
        }
      : {}),
  };
  const frame =
    picks.finalCard === "none"
      ? undefined
      : (card: ReactNode) => (
          <FinalFrame final={final} look={look} variant={picks.finalCard as Exclude<Picks["finalCard"], "none">}>
            {card}
          </FinalFrame>
        );
  const endBox =
    picks.endBox === "none" ? undefined : (
      <EndFx
        final={final}
        look={look}
        variant={picks.endBox}
        label={props.championLabel ?? "League champion"}
        weekLabel={props.weekLabel ?? ((w) => `Week ${w}`)}
      />
    );
  return (
    <Box sx={sx}>
      <FxStyles />
      <BracketView {...props} finalFrame={frame} endBox={endBox} />
    </Box>
  );
}
