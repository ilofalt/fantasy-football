"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import { useOpenMatchup } from "@/components/beta/Matchups";
import Celebrate from "./Celebrate";
import FinalsIntro from "./FinalsIntro";
import { useDevSetting, useFinals, type Final } from "./finals";
import { lookOf } from "./look";
import { OPTIONS, setPick, usePicks, type Picks } from "./picks";

// The dev picker (npm run dev only): a side panel to click through every finals option on the real page.
// Turn it on with localStorage.setItem("ff:finals-picker", "1") and reload. Each click saves the pick
// (localStorage "ff:finals-picks", and window.__picks) and shows it.

const W = 340;

type One = Exclude<keyof Picks, "extras">;

function Section({
  title,
  k,
  picks,
  chosen,
  action,
  onPick,
}: {
  title: string;
  k: One;
  picks: Picks;
  /** What Isaiah has clicked (the rest is the starting look, not a pick). */
  chosen: Partial<Picks>;
  action?: { label: string; run: () => void };
  onPick?: (id: string) => void;
}) {
  return (
    <Box sx={{ mb: 2.25 }}>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", mb: 0.75 }}>
        <Box sx={{ fontWeight: 800, fontSize: 14 }}>{title}</Box>
        {action && (
          <ButtonBase onClick={action.run} sx={{ fontSize: 12, fontWeight: 700, color: "#7aa7ff", px: 0.5 }}>
            {action.label}
          </ButtonBase>
        )}
      </Box>
      {OPTIONS[k].map(([id, label, blurb]) => {
        const on = chosen[k] === id;
        const showing = !on && picks[k] === id;
        return (
          <ButtonBase
            key={id}
            onClick={() => {
              setPick(k, id as never);
              onPick?.(id);
            }}
            sx={{
              display: "block",
              width: "100%",
              textAlign: "left",
              mb: 0.5,
              px: 1.25,
              py: 0.75,
              borderRadius: 1,
              border: `2px ${showing ? "dashed" : "solid"} ${on ? "#f5c542" : showing ? "#777" : "#333"}`,
              bgcolor: on ? "rgba(245,197,66,.12)" : "#181818",
            }}
          >
            <Box sx={{ fontWeight: 700, fontSize: 13, color: on ? "#f5c542" : "#fff" }}>
              {on ? "✓ " : ""}
              {label}
              {showing && (
                <Box component="span" sx={{ fontWeight: 500, fontSize: 11, color: "#999", ml: 0.75 }}>
                  showing now
                </Box>
              )}
            </Box>
            <Box sx={{ fontSize: 11.5, color: "#aaa", lineHeight: 1.35 }}>{blurb}</Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export default function FinalsPickerGate() {
  return useDevSetting("ff:finals-picker") === "1" ? <Picker /> : null;
}

function Picker() {
  const picks = usePicks();
  const { champ, toilet } = useFinals();
  const openMatchup = useOpenMatchup();
  const [open, setOpen] = useState(true);
  const [intro, setIntro] = useState<Final | null>(null);
  const [end, setEnd] = useState<Final | null>(null);
  const over = useDevSetting("ff:finals-pretend") === "over";
  const raw = useDevSetting("ff:finals-picks");
  const chosen = useMemo((): Partial<Picks> => {
    try {
      return JSON.parse(raw ?? "{}");
    } catch {
      return {};
    }
  }, [raw]);
  const closeIntro = useCallback(() => setIntro(null), []);
  const closeEnd = useCallback(() => setEnd(null), []);
  useEffect(() => {
    (window as unknown as { __picks?: Picks }).__picks = picks;
  }, [picks]);
  useEffect(() => {
    document.documentElement.style.setProperty("--ffn-picker-w", open ? `${W}px` : "0px");
    return () => {
      document.documentElement.style.removeProperty("--ffn-picker-w");
    };
  }, [open]);

  const openGame = (f: Final | null) => f && openMatchup(f.week, f.teams[0].manager, f.teams[1].manager);
  const toBracket = () => {
    document.querySelector<HTMLButtonElement>('[role=dialog] button[aria-label="Close"]')?.click();
    location.hash = "#bracket";
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 300);
  };
  const decided = (f: Final | null): Final | null =>
    f && (f.decided ? f : { ...f, decided: f.kind === "champ" ? f.teams[0].manager : f.teams[1].manager });
  const name = (f: Final | null) => (f ? `${f.teams[0].manager} vs ${f.teams[1].manager}` : "");

  if (!open)
    return (
      <ButtonBase
        onClick={() => setOpen(true)}
        sx={{ position: "fixed", right: 0, top: "40%", zIndex: 2100, bgcolor: "#111", color: "#f5c542", px: 1, py: 2, borderRadius: "8px 0 0 8px", fontWeight: 800, writingMode: "vertical-rl" }}
      >
        Finals picker
      </ButtonBase>
    );

  return (
    <Box
      sx={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        width: W,
        zIndex: 2100,
        bgcolor: "#0d0d0d",
        color: "#fff",
        borderLeft: "1px solid #333",
        overflowY: "auto",
        p: 1.75,
        fontFamily: "system-ui, sans-serif",
        boxShadow: "-8px 0 24px rgba(0,0,0,.4)",
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Box sx={{ fontWeight: 900, fontSize: 18, color: "#f5c542" }}>🏆 Finals picker 🚽</Box>
        <ButtonBase onClick={() => setOpen(false)} sx={{ color: "#aaa", fontSize: 12, px: 1 }}>
          Hide ›
        </ButtonBase>
      </Box>
      <Box sx={{ fontSize: 12, color: "#bbb", my: 1, lineHeight: 1.45 }}>
        Click an option to see it on the page. Gold is your pick; a dashed one is only what shows until you pick. The AI pictures aren&apos;t made
        yet: everyone&apos;s usual photo stands in, with a note saying what each picture will be.
      </Box>
      <ButtonBase
        onClick={() => {
          localStorage.setItem("ff:finals-pretend", over ? "" : "over");
          window.dispatchEvent(new Event("ff:finals-picks"));
        }}
        sx={{ width: "100%", justifyContent: "flex-start", gap: 1, mb: 2, p: 1, borderRadius: 1, border: "1px solid #444", fontSize: 12.5 }}
      >
        <Box component="span" sx={{ fontSize: 16 }}>{over ? "☑" : "☐"}</Box>
        Show it as if both games are over (see the winner&apos;s box and crown)
      </ButtonBase>

      <Box sx={{ fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#888", mb: 1 }}>BRACKET PAGE</Box>
      <Section title="Banner at the top" k="banner" picks={picks} chosen={chosen} action={{ label: "Go to Playoffs", run: toBracket }} />
      <Section title="The final games in the brackets" k="finalCard" picks={picks} chosen={chosen} action={{ label: "Go to Playoffs", run: toBracket }} />
      <Section title="The boxes at the end" k="endBox" picks={picks} chosen={chosen} action={{ label: "Go to Playoffs", run: toBracket }} />

      <Box sx={{ fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#888", mb: 1, mt: 3 }}>MATCHUP WINDOWS</Box>
      <Section title="Championship colors" k="champTheme" picks={picks} chosen={chosen} action={{ label: `Open ${name(champ)}`, run: () => openGame(champ) }} onPick={() => openGame(champ)} />
      {toilet && (
        <Section title="Toilet Bowl colors" k="toiletTheme" picks={picks} chosen={chosen} action={{ label: `Open ${name(toilet)}`, run: () => openGame(toilet) }} onPick={() => openGame(toilet)} />
      )}
      <Box sx={{ mb: 2.25 }}>
        <Box sx={{ fontWeight: 800, fontSize: 14, mb: 0.25 }}>What&apos;s in the window (pick any)</Box>
        <Box sx={{ fontSize: 11.5, color: "#aaa", mb: 0.75 }}>
          Above the score, in both games&apos; windows.{" "}
          {"extras" in chosen ? "" : "Not picked yet: these are what shows until you click one."}
        </Box>
        {OPTIONS.extras.map(([id, label, blurb]) => {
          const on = picks.extras.includes(id);
          return (
            <ButtonBase
              key={id}
              onClick={() => setPick("extras", on ? picks.extras.filter((x) => x !== id) : [...picks.extras, id])}
              sx={{ display: "flex", alignItems: "flex-start", gap: 1, width: "100%", textAlign: "left", mb: 0.5, px: 1.25, py: 0.75, borderRadius: 1, border: `2px solid ${on ? "#f5c542" : "#333"}`, bgcolor: on ? "rgba(245,197,66,.12)" : "#181818" }}
            >
              <Box component="span" sx={{ fontSize: 16, lineHeight: 1.1 }}>{on ? "☑" : "☐"}</Box>
              <Box>
                <Box sx={{ fontWeight: 700, fontSize: 13, color: on ? "#f5c542" : "#fff" }}>{label}</Box>
                <Box sx={{ fontSize: 11.5, color: "#aaa", lineHeight: 1.35 }}>{blurb}</Box>
              </Box>
            </ButtonBase>
          );
        })}
      </Box>

      <Box sx={{ fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#888", mb: 1, mt: 3 }}>WHEN IT&apos;S DECIDED</Box>
      <Section title="Championship: the winner" k="champEnd" picks={picks} chosen={chosen} action={{ label: "▶ Play", run: () => setEnd(decided(champ)) }} onPick={() => setEnd(decided(champ))} />
      {toilet && (
        <Section title="Toilet Bowl: the loser" k="toiletEnd" picks={picks} chosen={chosen} action={{ label: "▶ Play", run: () => setEnd(decided(toilet)) }} onPick={() => setEnd(decided(toilet))} />
      )}

      <Box sx={{ fontSize: 11, fontWeight: 800, letterSpacing: ".12em", color: "#888", mb: 1, mt: 3 }}>INTROS</Box>
      <Section title="Championship intro" k="champIntro" picks={picks} chosen={chosen} action={{ label: "▶ Play", run: () => setIntro(champ) }} onPick={() => setIntro(champ)} />
      {toilet && (
        <Section title="Toilet Bowl intro" k="toiletIntro" picks={picks} chosen={chosen} action={{ label: "▶ Play", run: () => setIntro(toilet) }} onPick={() => setIntro(toilet)} />
      )}
      <Box sx={{ fontSize: 11.5, color: "#aaa", mb: 2, lineHeight: 1.45 }}>
        Sound (an announcer or narrator voice and music) comes next, once you&apos;ve picked a style for each, since the
        script depends on it.
      </Box>

      <Box sx={{ fontSize: 12, color: "#bbb", borderTop: "1px solid #333", pt: 1.5, lineHeight: 1.5 }}>
        Done? Tell Claude &quot;picked&quot; and it will read your picks from this page.
      </Box>

      {intro && <FinalsIntro key={`${intro.kind}-${picks.champIntro}-${picks.toiletIntro}`} final={intro} onDone={closeIntro} />}
      {end && (
        <Celebrate
          key={`${end.kind}-${picks.champEnd}-${picks.toiletEnd}`}
          final={end}
          look={lookOf(end, picks)}
          variant={end.kind === "champ" ? picks.champEnd : picks.toiletEnd}
          onDone={closeEnd}
        />
      )}
    </Box>
  );
}
