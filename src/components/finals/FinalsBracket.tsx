"use client";

import type { ComponentProps, ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import BracketView from "@/components/BracketView";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, lookOf, type Look } from "./look";

// A bracket with its final dressed up (loaded only once a final is set): the final's card in the final's
// colors, and a spinning trophy or golden toilet in the box at the end (the champion, or who lost the Toilet Bowl).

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
  children,
}: {
  final: Final;
  look: Look;
  children: ReactNode;
}) {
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
}

function EndFx({
  final,
  look,
  label,
  weekLabel,
}: {
  final: Final;
  look: Look;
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
      <Box sx={{ position: "relative", perspective: 400, fontSize: 40, lineHeight: 1.1 }}>
        <Box
          component="span"
          sx={{
            display: "inline-block",
            ...iconSx,
            animation: `ffnSpinY ${who ? 6 : 3}s linear infinite`,
          }}
        >
          {who && champ ? "👑" : icon}
        </Box>
      </Box>
      <Box sx={{ position: "relative", minHeight: "1.4rem" }}>
        {who ? (
          name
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

export default function FinalsBracket({
  final,
  motw,
  ...props
}: ComponentProps<typeof BracketView> & { final: Final | null; motw: Final | null }) {
  return (
    <Box>
      <FxStyles />
      <BracketView
        {...props}
        finalFrame={
          final
            ? (card) => (
                <FinalFrame final={final} look={lookOf(final)}>
                  {card}
                </FinalFrame>
              )
            : undefined
        }
        gameFrame={
          motw
            ? (card, week, managers) =>
                week === motw.week && motw.teams.every((t) => managers.includes(t.manager)) ? (
                  <FinalFrame final={motw} look={lookOf(motw)}>
                    {card}
                  </FinalFrame>
                ) : (
                  card
                )
            : undefined
        }
        endBox={
          final ? (
            <EndFx
              final={final}
              look={lookOf(final)}
              label={props.championLabel ?? "League champion"}
              weekLabel={props.weekLabel ?? ((w) => `Week ${w}`)}
            />
          ) : undefined
        }
      />
    </Box>
  );
}
