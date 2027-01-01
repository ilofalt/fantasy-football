"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import type { SxProps, Theme } from "@mui/material/styles";
import { useBeta } from "@/components/beta/BetaContext";
import { weekName } from "@/lib/beta/rules";
import { useTape, type TapeRow } from "./data";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, linesOf, lookOf, recordOf, stakesOf, type Look } from "./look";
import { introSound, NAME_AT, SCENES, useIntroSound } from "./sound";

// The intro that plays, full screen, the first time someone opens a final in a session, or from its Replay
// button: a fight night for the Championship, a horror trailer for the Toilet Bowl. Scenes of their AI pictures
// (public/finals/) with words and effects over them, in time with the recording (./sound). A tap on Skip (or
// Escape) ends it.

const fill = { position: "absolute", inset: 0 } as const;
const center = {
  ...fill,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  px: 3,
} as const;
const a = (name: string, ms: number, delay = 0, ease = "cubic-bezier(.2,.8,.2,1)") =>
  `${name} ${ms}ms ${ease} ${delay}ms both`;
const vm = (n: number, max: number) => `min(${n}vmin, ${max}px)`;

interface Fighter {
  m: string;
  rec: string;
  hasRec: boolean;
  seed: number;
  pf: string;
  line: ReturnType<typeof linesOf>;
}

interface Data {
  final: Final;
  look: Look;
  A: Fighter;
  B: Fighter;
  week: string;
  tape: TapeRow[];
}

type Scene = { dur: number; el: ReactNode };

// --- Building blocks -----------------------------------------------------------------------------------

function T({
  children,
  size,
  max,
  color = "#fff",
  anim,
  sx,
}: {
  children: ReactNode;
  size: number;
  max: number;
  color?: string;
  anim?: string;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      sx={[
        {
          fontFamily: DISPLAY,
          fontWeight: 700,
          fontSize: vm(size, max),
          lineHeight: 1,
          textTransform: "uppercase",
          color,
          animation: anim,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

function Pic({
  m,
  scene,
  sx,
  inner,
  filter,
}: {
  m: string;
  scene: string;
  sx?: SxProps<Theme>;
  inner?: string;
  filter?: string;
}) {
  return (
    <Box sx={[{ position: "absolute", overflow: "hidden" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Face manager={m} scene={scene} sx={{ position: "absolute", inset: 0, fontSize: "24vmin", animation: inner, filter }} />
    </Box>
  );
}

function Flash({ delay = 0, color = "#fff" }: { delay?: number; color?: string }) {
  return (
    <Box
      aria-hidden
      sx={{ ...fill, bgcolor: color, opacity: 0, pointerEvents: "none", zIndex: 4, animation: `ffnFlash 450ms ease-out ${delay}ms forwards` }}
    />
  );
}

function Smoke() {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <Box
          key={i}
          aria-hidden
          sx={{
            position: "absolute",
            left: `${6 + i * 22}%`,
            bottom: "-14%",
            width: "50vmin",
            height: "50vmin",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(210,210,230,.45), transparent 70%)",
            filter: "blur(12px)",
            animation: `ffnSmoke ${2800 + i * 500}ms ease-out ${i * 260}ms infinite both`,
          }}
        />
      ))}
    </>
  );
}

function Spot({ x }: { x: string }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        top: 0,
        left: x,
        width: "80vmin",
        ml: "-40vmin",
        height: "100%",
        background: "linear-gradient(180deg, rgba(255,255,255,.3), transparent 88%)",
        clipPath: "polygon(43% 0, 57% 0, 100% 100%, 0 100%)",
        animation: a("ffnFadeIn", 500),
      }}
    />
  );
}

function Bolt({ color }: { color: string }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 40 200"
      aria-hidden
      sx={{
        position: "absolute",
        left: "50%",
        top: "4%",
        height: "92%",
        width: "8vmin",
        ml: "-4vmin",
        zIndex: 2,
        opacity: 0,
        filter: `drop-shadow(0 0 14px ${color})`,
        animation: "ffnBolt 900ms linear 250ms infinite",
      }}
    >
      <polyline points="24,0 8,78 28,90 10,200" fill="none" stroke={color} strokeWidth="5" strokeLinejoin="bevel" />
    </Box>
  );
}

/** A manager's stats line: "12-2 · 1 seed · 1,634.20 pts". */
const statLine = (f: Fighter) =>
  [f.hasRec ? f.rec : null, `${f.seed} seed`, `${f.pf} pts`].filter(Boolean).join(" · ");

// --- The Championship: a fight night ----------------------------------------------------------------------

/** `nameAt`: when the announcer says the name, in ms. */
function Walkout({ d, f, side, ms, nameAt }: { d: Data; f: Fighter; side: "left" | "right"; ms: number; nameAt: number }) {
  const left = side === "left";
  return (
    <Box sx={{ ...fill, background: "radial-gradient(70% 90% at 50% 30%, #2a0d12, #000 72%)" }}>
      <Spot x={left ? "25%" : "75%"} />
      <Smoke />
      <Pic
        m={f.m}
        scene="walkout"
        inner={a("ffnPushIn", ms, 0, "linear")}
        filter="contrast(1.08)"
        sx={{
          top: { xs: "6%", sm: "10%" },
          height: { xs: "52%", sm: "80%" },
          width: { xs: "78%", sm: "42%" },
          left: { xs: "11%", sm: left ? "6%" : "52%" },
          borderRadius: 2,
          border: `3px solid ${d.look.accent}`,
          boxShadow: `0 0 40px ${d.look.accent}55`,
          animation: a(left ? "ffnFromL" : "ffnFromR", 650),
        }}
      />
      <Box
        sx={{
          position: "absolute",
          top: { xs: "62%", sm: "50%" },
          transform: { sm: "translateY(-50%)" },
          left: { xs: "6%", sm: left ? "52%" : "6%" },
          right: { xs: "6%", sm: left ? "4%" : "52%" },
          textAlign: { xs: "center", sm: left ? "left" : "right" },
        }}
      >
        <T size={4} max={24} color={d.look.accent} anim={a("ffnFadeIn", 300, 300)} sx={{ letterSpacing: ".2em" }}>
          {left ? "In this corner" : "And in this corner"}
        </T>
        {/* The name hits again as the announcer says it. */}
        <Box sx={{ animation: `ffnHit 900ms cubic-bezier(.2,.8,.2,1) ${nameAt}ms`, transformOrigin: { xs: "50% 50%", sm: left ? "0 50%" : "100% 50%" } }}>
          <T size={15} max={120} anim={a("ffnSlam", 700, 500)} sx={{ my: 1, textShadow: "0 6px 0 rgba(0,0,0,.5)" }}>
            {f.m}
          </T>
        </Box>
        <T size={3.6} max={22} color="#ddd" anim={a("ffnFromB", 500, 900)} sx={{ letterSpacing: ".08em", fontWeight: 500 }}>
          {statLine(f)}
        </T>
        <Box
          sx={{
            mt: 1.5,
            fontFamily: DISPLAY,
            fontStyle: "italic",
            fontSize: vm(4.4, 28),
            color: "#fff",
            lineHeight: 1.25,
            animation: a("ffnFadeIn", 500, 1100),
          }}
        >
          {f.line.story ?? `“${f.line.hype}”`}
        </Box>
      </Box>
      <Flash delay={500} />
      <Flash delay={nameAt} />
    </Box>
  );
}

function Tape({ d }: { d: Data }) {
  return (
    <Box sx={{ ...fill, background: "linear-gradient(180deg, #14060a, #000)" }}>
      <Box sx={{ ...center, justifyContent: "center", gap: 2 }}>
        <T size={7} max={56} color={d.look.accent} anim={a("ffnSlam", 600)}>
          Tale of the tape
        </T>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "4vmin", width: "100%" }}>
          {[d.A, d.B].map((f, i) => (
            <Box key={f.m} sx={{ order: i ? 3 : 1, textAlign: "center", width: "26vmin" }}>
              <Face manager={f.m} sx={{ width: "18vmin", height: "18vmin", mx: "auto", borderRadius: "50%", border: `3px solid ${d.look.accent}`, fontSize: "8vmin" }} />
              <T size={4.6} max={34} sx={{ mt: 1 }}>
                {f.m}
              </T>
            </Box>
          ))}
          <T size={4} max={28} color={d.look.accent} sx={{ order: 2 }}>
            vs
          </T>
        </Box>
        <Box sx={{ width: "min(92vw, 720px)", display: "grid", gridTemplateColumns: "1fr auto 1fr", rowGap: "1.2vmin", columnGap: "3vmin" }}>
          {d.tape.map((r, k) => (
            <Box key={r.label} sx={{ display: "contents" }}>
              {([0, 1] as const).map((i) => (
                <Box
                  key={i}
                  sx={{
                    order: 0,
                    gridColumn: i ? 3 : 1,
                    gridRow: k + 1,
                    textAlign: i ? "left" : "right",
                    fontFamily: DISPLAY,
                    fontWeight: 700,
                    fontSize: vm(5, 36),
                    color: r.edge === i ? d.look.accent : "#fff",
                    animation: a(i ? "ffnFromR" : "ffnFromL", 500, 300 + k * 260),
                  }}
                >
                  {r.values[i]}
                </Box>
              ))}
              <Box
                sx={{
                  gridColumn: 2,
                  gridRow: k + 1,
                  alignSelf: "center",
                  textAlign: "center",
                  fontSize: vm(2.6, 16),
                  letterSpacing: ".12em",
                  textTransform: "uppercase",
                  color: "#aaa",
                  animation: a("ffnFadeIn", 300, 300 + k * 260),
                }}
              >
                {r.label}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

function FaceOff({ d }: { d: Data }) {
  return (
    <Box sx={{ ...fill, background: "#000", animation: a("ffnShake", 400, 300) }}>
      {[d.A, d.B].map((f, i) => (
        <Pic
          key={f.m}
          m={f.m}
          scene="walkout"
          filter="contrast(1.15) saturate(1.1)"
          sx={{
            top: "12%",
            bottom: "22%",
            width: "47%",
            [i ? "right" : "left"]: 0,
            animation: a(i ? "ffnFromR" : "ffnFromL", 500),
            maskImage: `linear-gradient(${i ? "270deg" : "90deg"}, #000 70%, transparent)`,
          }}
        />
      ))}
      <Bolt color={d.look.accent} />
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "5%", textAlign: "center" }}>
        <T size={12} max={96} color={d.look.accent} anim={a("ffnSlam", 600, 250)} sx={{ textShadow: "0 5px 0 rgba(0,0,0,.6)" }}>
          Face off
        </T>
      </Box>
      <Flash delay={250} />
    </Box>
  );
}

function champFight(d: Data): Scene[] {
  const [open, one, two, tape, face, trophy] = SCENES.champ;
  // With "This is Championship Night!"
  const title = 2300;
  return [
    {
      dur: open,
      el: (
        <Box sx={{ ...fill, background: "radial-gradient(60% 80% at 50% 40%, #3a0a10, #000 70%)" }}>
          <Smoke />
          <Box sx={center}>
            <T size={3.2} max={20} color="#f3b7bf" anim={a("ffnFadeIn", 400)} sx={{ letterSpacing: ".4em", mb: 2 }}>
              Live · Pay-per-view
            </T>
            <T size={13} max={120} color={d.look.accent} anim={a("ffnSlam", 700, title)} sx={{ textShadow: "0 6px 0 #000" }}>
              Championship
            </T>
            <T size={13} max={120} anim={a("ffnSlam", 700, title + 350)}>
              Night
            </T>
          </Box>
          <Flash delay={title} />
        </Box>
      ),
    },
    { dur: one, el: <Walkout d={d} f={d.A} side="left" ms={one} nameAt={NAME_AT[0]} /> },
    { dur: two, el: <Walkout d={d} f={d.B} side="right" ms={two} nameAt={NAME_AT[1]} /> },
    { dur: tape, el: <Tape d={d} /> },
    { dur: face, el: <FaceOff d={d} /> },
    {
      dur: trophy,
      el: (
        <Box sx={{ ...center, background: "radial-gradient(50% 50% at 50% 45%, #3d2e07, #000 75%)" }}>
          <Box sx={{ fontSize: vm(30, 220), lineHeight: 1, animation: `${a("ffnSlam", 700)}, ffnPulse 1.4s ease-in-out 700ms infinite`, filter: `drop-shadow(0 0 30px ${d.look.accent})` }}>
            🏆
          </Box>
          <T size={9} max={72} color={d.look.accent} anim={a("ffnFromB", 500, 500)} sx={{ mt: 2 }}>
            One trophy
          </T>
          <T size={4} max={26} anim={a("ffnFadeIn", 400, 1000)} sx={{ mt: 1, letterSpacing: ".2em" }}>
            {d.week} · {stakesOf(d.final)[0].replace(/^Winner: /, "")}
          </T>
        </Box>
      ),
    },
  ];
}

// --- The Toilet Bowl: a horror trailer ---------------------------------------------------------------------

function toiletHorror(d: Data): Scene[] {
  const red = "#d50000";
  const [open, one, two, lines, title] = SCENES.toilet;
  // When each line comes up, and how long it stays.
  const at = [100, 1400, 2600, 4500];
  const stay = [1250, 1150, 1700];
  const flash = (f: Fighter, dur: number) => ({
    dur,
    el: (
      <Box sx={{ ...fill, bgcolor: "#000" }}>
        <Pic m={f.m} scene="mugshot" filter="grayscale(.5) sepia(.4) hue-rotate(50deg) contrast(1.4) brightness(.8)" sx={{ inset: 0, animation: "ffnGlitch 700ms steps(2) infinite" }} />
        <Box sx={{ ...fill, background: "radial-gradient(70% 70% at 50% 50%, transparent 40%, #000)" }} />
        <Box sx={{ position: "absolute", bottom: "10%", left: 0, right: 0, textAlign: "center" }}>
          <T size={16} max={140} color={red} anim="ffnFlicker 600ms linear infinite" sx={{ textShadow: "0 0 20px #000" }}>
            {f.hasRec ? f.rec : f.m}
          </T>
        </Box>
        <Flash delay={0} />
      </Box>
    ),
  });
  const beats = ["This weekend", "One of them", "Runs the 40", "Drunk."];
  return [
    {
      dur: open,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          <Box sx={{ position: "absolute", top: 0, left: "20%", right: "20%", height: 6, bgcolor: "#e8ffe8", boxShadow: "0 0 60px 20px rgba(200,255,200,.35)", animation: "ffnFlicker 1.3s linear infinite" }} />
          <Box sx={{ fontFamily: "'Courier New', monospace", fontSize: { xs: "3vw", sm: vm(4.4, 30) }, color: red, letterSpacing: ".1em", textTransform: "uppercase", animation: "ffnType 1800ms steps(40) 300ms both", whiteSpace: "nowrap" }}>
            Somewhere at the bottom of the standings…
          </Box>
        </Box>
      ),
    },
    flash(d.A, one),
    flash(d.B, two),
    {
      dur: lines,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          {beats.map((b, i) => (
            <T
              key={b}
              size={i === 3 ? 20 : 11}
              max={i === 3 ? 180 : 90}
              color={i === 3 ? red : "#eee"}
              anim={i === 3 ? `${a("ffnSlam", 400, at[3])}, ffnShake 300ms linear ${at[3] + 400}ms 2` : `ffnFadeInOut ${stay[i]}ms linear ${at[i]}ms both`}
              sx={{ position: "absolute", letterSpacing: ".04em", textShadow: i === 3 ? "0 0 30px #500" : undefined }}
            >
              {b}
            </T>
          ))}
        </Box>
      ),
    },
    {
      dur: title,
      el: (
        <Box sx={{ ...center, background: "radial-gradient(60% 60% at 50% 50%, #200, #000)" }}>
          <Box sx={{ position: "relative" }}>
            <T size={13} max={120} color={red} anim={a("ffnFadeIn", 500)} sx={{ textShadow: "0 0 24px #600" }}>
              {d.look.title}
            </T>
            {[12, 30, 47, 66, 84].map((x, i) => (
              <Box key={x} aria-hidden sx={{ position: "absolute", top: "88%", left: `${x}%`, width: 8, height: 30 + (i % 3) * 18, bgcolor: red, borderRadius: "0 0 8px 8px", transformOrigin: "50% 0", animation: `ffnDrip ${1400 + i * 200}ms ease-in ${300 + i * 150}ms both` }} />
            ))}
          </Box>
          <T size={3.4} max={20} color="#aaa" anim={a("ffnFadeIn", 500, 1200)} sx={{ mt: 6, letterSpacing: ".4em" }}>
            {d.week}
          </T>
        </Box>
      ),
    },
  ];
}

// --- Playing them --------------------------------------------------------------------------------------------

function Timeline({ scenes, onEnd }: { scenes: Scene[]; onEnd: () => void }) {
  const [i, setI] = useState(0);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  // Only the scenes' lengths: a redraw (the page's live scores) mustn't restart the clock.
  const durs = scenes.map((s) => s.dur).join(",");
  useEffect(() => {
    const list = durs.split(",").map(Number);
    if (i >= list.length) {
      end.current();
      return;
    }
    const t = setTimeout(() => setI((x) => x + 1), list[i]);
    return () => clearTimeout(t);
  }, [i, durs]);
  if (i >= scenes.length) return null;
  return (
    <Box key={i} sx={fill}>
      {scenes[i].el}
    </Box>
  );
}

function useIntroData(final: Final): Data {
  const { state } = useBeta();
  const [x, y] = final.teams;
  const tape = useTape(final, [x.manager, y.manager]);
  const fighter = (t: typeof x): Fighter => ({
    m: t.manager,
    rec: recordOf(t),
    hasRec: t.wins + t.losses + t.ties > 0,
    seed: t.seed,
    pf: t.pointsFor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    line: linesOf(t.manager),
  });
  return {
    final,
    look: lookOf(final),
    A: fighter(x),
    B: fighter(y),
    week: state ? weekName(state, final.week) : `Week ${final.week}`,
    tape,
  };
}

/** Whether this device wants the intros quiet. */
const MUTE_KEY = "ff:finals-mute";

export default function FinalsIntro({ final, onDone }: { final: Final; onDone: () => void }) {
  const d = useIntroData(final);
  const [closing, setClosing] = useState(false);
  const sound = introSound(final);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const { ready } = useIntroSound(sound, muted || closing);
  const toggleMute = () => {
    try {
      localStorage.setItem(MUTE_KEY, muted ? "" : "1");
    } catch {}
    setMuted(!muted);
  };
  const finish = useCallback(() => {
    setClosing(true);
    setTimeout(onDone, 350);
  }, [onDone]);
  useEffect(() => {
    // First in line, so Escape ends the intro without closing the matchup window behind it.
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      finish();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [finish]);
  return createPortal(
    <Box
      className="ffn-motion"
      role="dialog"
      aria-label={`${d.look.title}: ${d.A.m} vs. ${d.B.m}`}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        bgcolor: "#000",
        color: "#fff",
        overflow: "hidden",
        animation: closing ? "ffnFadeOut 350ms both" : "ffnFadeIn 250ms both",
      }}
    >
      <FxStyles />
      {ready && <Timeline scenes={final.kind === "champ" ? champFight(d) : toiletHorror(d)} onEnd={finish} />}
      {sound && (
        <ButtonBase
          onClick={toggleMute}
          aria-label={muted ? "Turn the sound on" : "Turn the sound off"}
          sx={{
            position: "absolute",
            top: 12,
            left: 12,
            zIndex: 10,
            width: 38,
            height: 38,
            borderRadius: "50%",
            bgcolor: "rgba(0,0,0,.55)",
            border: "1px solid rgba(255,255,255,.4)",
            fontSize: "1rem",
          }}
        >
          {muted ? "🔇" : "🔊"}
        </ButtonBase>
      )}
      <ButtonBase
        onClick={finish}
        sx={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 10,
          px: 1.75,
          py: 0.75,
          borderRadius: 5,
          bgcolor: "rgba(0,0,0,.55)",
          border: "1px solid rgba(255,255,255,.4)",
          color: "#fff",
          fontWeight: 700,
          fontSize: "0.85rem",
        }}
      >
        Skip ›
      </ButtonBase>
    </Box>,
    document.body,
  );
}

