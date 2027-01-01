"use client";

import { Suspense, useCallback, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Celebrate from "./Celebrate";
import { useStatus, useTape } from "./data";
import { FinalsIntro, introKey, type Final } from "./finals";
import { DISPLAY, FxStyles, LookFx, linesOf, lookOf, recordOf, stakesOf, type Look } from "./look";
import { Finalist, StatusTag } from "./parts";
import { usePicks } from "./picks";

// The top of a final's matchup window, in the final's colors: the two of them facing off, what's at
// stake, the clock, the tale of the tape. Once it's decided, the champion is crowned (or the Toilet Bowl's
// loser flushed) the first time this device opens it.

function Meter({ final, names, chance, look }: { final: Final; names: [string, string]; chance: number; look: Look }) {
  // The Toilet Bowl's shows each one's chance to lose it.
  const toilet = final.kind === "toilet";
  const left = toilet ? 1 - chance : chance;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return (
    <Box sx={{ position: "relative", mt: 1.5 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", fontSize: "0.72rem", fontWeight: 700, color: look.soft, mb: 0.5 }}>
        <span>
          {names[0]} {pct(left)}
        </span>
        <span style={{ textTransform: "uppercase", letterSpacing: ".08em" }}>{toilet ? "🚽 Flush meter" : "🏆 Trophy odds"}</span>
        <span>
          {pct(1 - left)} {names[1]}
        </span>
      </Stack>
      <Box sx={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", bgcolor: "rgba(0,0,0,.3)" }}>
        <Box sx={{ width: pct(left), bgcolor: look.accent, transition: "width 600ms" }} />
        <Box sx={{ flex: 1, bgcolor: `${look.soft}66` }} />
      </Box>
    </Box>
  );
}

function Tape({ final, names, look }: { final: Final; names: [string, string]; look: Look }) {
  const rows = useTape(final, names);
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "1fr auto 1fr",
        columnGap: 1.5,
        rowGap: 0.25,
        alignItems: "center",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {rows.map((r) => {
        const value = (i: 0 | 1) => (
          <Typography
            sx={{
              textAlign: i ? "left" : "right",
              fontWeight: r.edge === i ? 800 : 500,
              color: r.edge === i ? look.accent : look.ink,
              fontSize: "0.9rem",
            }}
          >
            {r.values[i]}
          </Typography>
        );
        return (
          <Box key={r.label} sx={{ display: "contents" }}>
            {value(0)}
            <Typography
              sx={{
                textAlign: "center",
                fontSize: "0.68rem",
                fontWeight: 700,
                letterSpacing: ".08em",
                textTransform: "uppercase",
                color: look.soft,
              }}
            >
              {r.label}
            </Typography>
            {value(1)}
          </Box>
        );
      })}
    </Box>
  );
}

export default function FinalsWindow({
  final,
  a,
  b,
  chance,
}: {
  final: Final;
  /** The managers on the left and the right, as the scoreboard under it has them. */
  a: string;
  b: string;
  /** a's chance to win, while it's on. */
  chance: number | null;
}) {
  const picks = usePicks();
  const look = lookOf(final, picks);
  const status = useStatus(final);
  const names: [string, string] = [a, b];
  const team = (m: string) => final.teams.find((t) => t.manager === m)!;
  const has = (x: (typeof picks.extras)[number]) => picks.extras.includes(x);
  const [tapeOpen, setTapeOpen] = useState(false);
  const [win, lose] = stakesOf(final);
  // The intro plays by itself once a session (FinalsIntroGate); this plays it again, as often as they like.
  const [replay, setReplay] = useState(false);
  const endReplay = useCallback(() => setReplay(false), []);

  // The celebration, once per device when it's decided (the dev picker plays them itself).
  const seenKey = `ff:finals-celebrated:${introKey(final)}`;
  // Only ever drawn in the browser (in the matchup window, opened by a tap).
  const [seen, setSeen] = useState(() => {
    try {
      return !!localStorage.getItem(seenKey);
    } catch {
      return true;
    }
  });
  const celebrate = !!final.decided && !seen;
  const done = useCallback(() => {
    try {
      localStorage.setItem(seenKey, "1");
    } catch {}
    setSeen(true);
  }, [seenKey]);

  return (
    <Box
      className="ffn-motion"
      data-testid="finals-window"
      sx={{
        position: "relative",
        overflow: "hidden",
        borderRadius: 2,
        background: look.bg,
        color: look.ink,
        border: `2px solid ${look.accent}`,
        px: { xs: 1.5, sm: 2.5 },
        pt: { xs: 1.25, sm: 1.75 },
        pb: { xs: 1.25, sm: 1.75 },
        mb: { xs: 1, sm: 1.5 },
      }}
    >
      <FxStyles />
      <LookFx look={look} />
      <Stack direction="row" sx={{ position: "relative", justifyContent: "space-between", alignItems: "center" }}>
        <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, letterSpacing: ".12em", textTransform: "uppercase", color: look.soft }}>
          {look.kicker}
        </Typography>
        {has("countdown") && <StatusTag status={status} look={look} />}
      </Stack>
      <Typography
        sx={{
          position: "relative",
          textAlign: "center",
          fontFamily: look.font,
          fontWeight: 700,
          textTransform: "uppercase",
          color: look.accent,
          fontSize: { xs: "1.7rem", sm: "2.4rem" },
          lineHeight: 1.05,
          my: { xs: 0.5, sm: 0.75 },
          textShadow: "0 2px 0 rgba(0,0,0,.25)",
        }}
      >
        {look.icon} {look.title}
      </Typography>
      <Box sx={{ position: "relative", textAlign: "center" }}>
        <ButtonBase
          onClick={() => setReplay(true)}
          sx={{
            px: 1.5,
            py: 0.5,
            borderRadius: 5,
            border: `1px solid ${look.accent}`,
            bgcolor: "rgba(0,0,0,.35)",
            color: "#fff",
            fontSize: "0.75rem",
            fontWeight: 700,
          }}
        >
          ▶ Replay intro
        </ButtonBase>
      </Box>

      {has("faceoff") && (
        <Stack direction="row" sx={{ position: "relative", alignItems: "center", justifyContent: "center", gap: { xs: 1.5, sm: 3 }, my: 1 }}>
          {names.map((m, i) => (
            <Stack key={m} sx={{ alignItems: "center", order: i ? 3 : 1, width: { xs: 120, sm: 170 }, textAlign: "center" }}>
              <Finalist final={final} manager={m} size={76} look={look} />
              <Typography sx={{ mt: 0.75, fontFamily: look.font, fontWeight: 700, fontSize: "1.05rem", lineHeight: 1.1 }}>{m}</Typography>
              <Typography sx={{ fontSize: "0.72rem", color: look.soft, lineHeight: 1.3, fontStyle: "italic" }}>
                “{final.kind === "champ" ? linesOf(m).hype : linesOf(m).roast}”
              </Typography>
            </Stack>
          ))}
          <Typography sx={{ order: 2, fontFamily: DISPLAY, fontWeight: 700, fontSize: { xs: "1.4rem", sm: "2rem" }, color: look.accent }}>
            VS
          </Typography>
        </Stack>
      )}

      {has("stakes") && (
        <Typography
          sx={{
            position: "relative",
            textAlign: "center",
            fontSize: { xs: "0.8rem", sm: "0.88rem" },
            fontWeight: 700,
            mt: 0.5,
          }}
        >
          {final.decided ? (
            final.kind === "champ" ? (
              `👑 ${final.decided}: ${win.replace(/^Winner: /, "")}`
            ) : (
              `🚽 ${final.decided} runs the drunk NFL combine`
            )
          ) : (
            <>
              {win}
              <Box component="span" sx={{ color: look.soft, fontWeight: 500 }}>
                {" · "}
                {lose}
              </Box>
            </>
          )}
        </Typography>
      )}

      {has("meter") && chance !== null && !final.decided && <Meter final={final} names={names} chance={chance} look={look} />}

      {has("tape") && (
        <Box sx={{ position: "relative", mt: 1.25, pt: 1, borderTop: `1px solid ${look.accent}55` }}>
          <ButtonBase
            onClick={() => setTapeOpen((o) => !o)}
            aria-expanded={tapeOpen}
            sx={{
              display: { xs: "flex", sm: "none" },
              width: "100%",
              justifyContent: "center",
              fontSize: "0.72rem",
              fontWeight: 700,
              letterSpacing: ".1em",
              textTransform: "uppercase",
              color: look.soft,
              py: 0.25,
            }}
          >
            {final.kind === "champ" ? "Tale of the tape" : "Tale of the stank"} {tapeOpen ? "▴" : "▾"}
          </ButtonBase>
          <Typography
            sx={{
              display: { xs: "none", sm: "block" },
              textAlign: "center",
              fontSize: "0.72rem",
              fontWeight: 700,
              letterSpacing: ".1em",
              textTransform: "uppercase",
              color: look.soft,
              mb: 0.5,
            }}
          >
            {final.kind === "champ" ? "Tale of the tape" : "Tale of the stank"}
          </Typography>
          <Box sx={{ display: { xs: tapeOpen ? "block" : "none", sm: "block" }, mt: { xs: 0.5, sm: 0 } }}>
            <Tape final={final} names={names} look={look} />
          </Box>
        </Box>
      )}

      {!has("faceoff") && (
        <Typography sx={{ position: "relative", textAlign: "center", fontSize: "0.8rem", color: look.soft }}>
          {names.map((m) => `${m} (${recordOf(team(m))})`).join("  vs  ")}
        </Typography>
      )}

      {replay && (
        <Suspense fallback={null}>
          <FinalsIntro final={final} onDone={endReplay} />
        </Suspense>
      )}

      {celebrate && (
        <Celebrate
          final={final}
          look={look}
          variant={final.kind === "champ" ? picks.champEnd : picks.toiletEnd}
          onDone={done}
        />
      )}
    </Box>
  );
}
