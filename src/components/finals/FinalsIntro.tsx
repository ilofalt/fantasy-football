"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import type { SxProps, Theme } from "@mui/material/styles";
import { useBeta } from "@/components/beta/BetaContext";
import { useTeamProjection } from "@/components/beta/LeaguePanel";
import { weekName } from "@/lib/beta/rules";
import { rnd } from "./Celebrate";
import { useTape, type TapeRow } from "./data";
import type { Final } from "./finals";
import { DISPLAY, Face, FxStyles, hasArt, linesOf, lookOf, recordOf, stakesOf, type Look } from "./look";
import { usePicks, type Picks } from "./picks";

// The intro that plays, full screen, the first time someone opens a final in a session, or from its Replay button: 12–20 seconds of
// scenes, each a picture (the AI ones in public/finals/, once made) with words and effects over it. A tap
// on Skip (or Escape) ends it.

const DEV = process.env.NODE_ENV === "development";
const SERIF = "Georgia, 'Times New Roman', serif";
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
  proj: number | null;
  line: ReturnType<typeof linesOf>;
}

interface Data {
  final: Final;
  look: Look;
  A: Fighter;
  B: Fighter;
  week: string;
  tape: TapeRow[];
  everyone: string[];
}

type Scene = { dur: number; el: ReactNode };

// --- Building blocks -----------------------------------------------------------------------------------

function T({
  children,
  size,
  max,
  color = "#fff",
  font = DISPLAY,
  anim,
  sx,
}: {
  children: ReactNode;
  size: number;
  max: number;
  color?: string;
  font?: string;
  anim?: string;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      sx={[
        {
          fontFamily: font,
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

/** What the AI picture in this spot will be (on the dev site only, until the pictures are in). */
function AiTag({ text }: { text?: string }) {
  if (!DEV || !text) return null;
  return (
    <Box
      sx={{
        position: "absolute",
        left: 8,
        right: 8,
        bottom: 8,
        zIndex: 3,
        fontFamily: "system-ui, sans-serif",
        fontSize: 11,
        fontWeight: 500,
        textTransform: "none",
        color: "#fff",
        bgcolor: "rgba(0,0,0,.65)",
        border: "1px dashed rgba(255,255,255,.6)",
        borderRadius: 1,
        px: 1,
        py: 0.25,
        textAlign: "left",
      }}
    >
      AI picture: {text}
    </Box>
  );
}

function Pic({
  m,
  scene,
  tag,
  sx,
  inner,
  filter,
}: {
  m: string;
  scene: string;
  tag?: string;
  sx?: SxProps<Theme>;
  inner?: string;
  filter?: string;
}) {
  return (
    <Box sx={[{ position: "absolute", overflow: "hidden" }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Face manager={m} scene={scene} sx={{ position: "absolute", inset: 0, fontSize: "24vmin", animation: inner, filter }} />
      <AiTag text={hasArt(m, scene) ? undefined : tag} />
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

function Smoke({ color = "rgba(210,210,230,.45)" }: { color?: string }) {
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
            background: `radial-gradient(circle, ${color}, transparent 70%)`,
            filter: "blur(12px)",
            animation: `ffnSmoke ${2800 + i * 500}ms ease-out ${i * 260}ms infinite both`,
          }}
        />
      ))}
    </>
  );
}

function Spot({ x = "50%", color = "rgba(255,255,255,.28)", flicker = false }: { x?: string; color?: string; flicker?: boolean }) {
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
        background: `linear-gradient(180deg, ${color}, transparent 88%)`,
        clipPath: "polygon(43% 0, 57% 0, 100% 100%, 0 100%)",
        animation: flicker ? "ffnFlicker 1.6s linear infinite" : a("ffnFadeIn", 500),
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

function Letterbox() {
  return (
    <>
      {(["top", "bottom"] as const).map((edge) => (
        <Box key={edge} aria-hidden sx={{ position: "absolute", left: 0, right: 0, [edge]: 0, height: "11%", bgcolor: "#000", zIndex: 3 }} />
      ))}
    </>
  );
}

function Burst({ x, y, at, colors }: { x: string; y: string; at: number; colors: string[] }) {
  return (
    <Box aria-hidden sx={{ position: "absolute", left: x, top: y }}>
      {Array.from({ length: 18 }, (_, i) => {
        const ang = (i / 18) * Math.PI * 2;
        const r = 70 + rnd(i + at) * 60;
        return (
          <Box
            key={i}
            sx={{
              position: "absolute",
              width: 5,
              height: 5,
              borderRadius: "50%",
              bgcolor: colors[i % colors.length],
              boxShadow: `0 0 8px ${colors[i % colors.length]}`,
              "--x": `${Math.cos(ang) * r}px`,
              "--y": `${Math.sin(ang) * r}px`,
              animation: `ffnBurst 1200ms cubic-bezier(.1,.7,.3,1) ${at}ms both`,
            }}
          />
        );
      })}
    </Box>
  );
}

/** A manager's stats line: "12-2 · 1 seed · 1,634.20 pts". */
const statLine = (f: Fighter) =>
  [f.hasRec ? f.rec : null, `${f.seed} seed`, `${f.pf} pts`].filter(Boolean).join(" · ");

// The AI pictures' scenes, for the four in this year's finals; anyone else gets the generic one.
const IDEAS: Record<string, Record<string, string>> = {
  Matthew: {
    walkout: "Matt walking out in a gold robe and a crown, through smoke",
    uniform: "Matt in a football uniform, helmet under his arm, stadium lights",
    fighter: "Matt as a fighting-game character, fists up, crown on",
    trailer: "Matt alone on a throne of trophies, moody light",
  },
  Ethan: {
    walkout: "Ethan in a lifting singlet, chalk cloud, light glaring off his head",
    uniform: "Ethan in a football uniform, flexing, stadium lights",
    fighter: "Ethan as a fighting-game character, deadlifting the trophy",
    trailer: "Ethan mid-deadlift in an empty gym, nobody watching",
  },
  Chris: {
    nature: "Chris asleep at an office desk, laptop open, 'allegedly working'",
    mugshot: "Chris in a grimy gas-station bathroom under a flickering green light",
    walkout: "Chris walking out in a bathrobe and flip-flops, holding a complaint form",
    combine: "Chris in combine spandex, mid-40 with a beer in his hand",
  },
  Andrew: {
    nature: "Andrew at a casino craps table at 4 a.m., chips everywhere",
    mugshot: "Andrew lit by a slot machine in an empty casino at 4 a.m.",
    walkout: "Andrew walking out in a hoodie and sunglasses, pushing a slot-machine bucket",
    combine: "Andrew in combine spandex, mid-40 with a beer in his hand",
  },
};
const GENERIC: Record<string, (m: string) => string> = {
  walkout: (m) => `${m} walking out to the ring in a robe, through smoke`,
  uniform: (m) => `${m} in a football uniform, helmet under his arm`,
  fighter: (m) => `${m} as a fighting-game character`,
  trailer: (m) => `${m} in a dramatic movie-poster close-up`,
  nature: (m) => `${m} in the wild, like a nature documentary`,
  mugshot: (m) => `${m} in a horror-movie still, lit by a flickering light`,
  combine: (m) => `${m} in combine spandex, running the 40 with a beer`,
};
const idea = (m: string, scene: string) => IDEAS[m]?.[scene] ?? GENERIC[scene]?.(m);

/** The combine's measurables: the same made-up numbers for the same manager every time. */
function measurables(m: string) {
  const h = [...m].reduce((s, c) => s + c.charCodeAt(0), 0);
  return [
    ["40-yard dash (projected)", `${(8.4 + (h % 31) / 10).toFixed(1)}s`, 0.35 + (h % 5) / 10],
    ["Beer chug", `${2 + (h % 4)}.${h % 10}s`, 0.9 - (h % 4) / 10],
    ["Bench (reps of 135)", `${h % 4}`, 0.1 + (h % 4) / 10],
    ["Vertical", `${9 + (h % 8)}"`, 0.2 + (h % 8) / 20],
  ] as const;
}

// --- Scenes used by more than one intro ------------------------------------------------------------------

function Walkout({ d, f, side, sad = false, ms = 2800 }: { d: Data; f: Fighter; side: "left" | "right"; sad?: boolean; ms?: number }) {
  const left = side === "left";
  const champ = d.final.kind === "champ";
  return (
    <Box sx={{ ...fill, background: sad ? d.look.bg : "radial-gradient(70% 90% at 50% 30%, #2a0d12, #000 72%)" }}>
      {sad && <Box sx={{ ...fill, bgcolor: "rgba(0,0,0,.45)" }} />}
      <Spot x={left ? "25%" : "75%"} flicker={sad} color={sad ? "rgba(255,255,220,.18)" : "rgba(255,255,255,.3)"} />
      {!sad && <Smoke />}
      <Pic
        m={f.m}
        scene="walkout"
        tag={idea(f.m, "walkout")}
        inner={a("ffnPushIn", ms, 0, "linear")}
        filter={sad ? "saturate(.6) brightness(.85)" : "contrast(1.08)"}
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
        <T size={15} max={120} anim={a(sad ? "ffnSag" : "ffnSlam", 700, 500)} sx={{ my: 1, textShadow: "0 6px 0 rgba(0,0,0,.5)" }}>
          {f.m}
        </T>
        <T size={3.6} max={22} color="#ddd" anim={a("ffnFromB", 500, 900)} sx={{ letterSpacing: ".08em", fontWeight: 500 }}>
          {statLine(f)}
        </T>
        <Box
          sx={{
            mt: 1.5,
            fontFamily: sad ? SERIF : DISPLAY,
            fontStyle: "italic",
            fontSize: vm(4.4, 28),
            color: "#fff",
            lineHeight: 1.25,
            animation: a("ffnFadeIn", 500, 1100),
          }}
        >
          {champ && f.line.story ? f.line.story : `“${champ ? f.line.hype : f.line.roast}”`}
        </Box>
      </Box>
      {sad && (
        <Box sx={{ position: "absolute", right: 16, bottom: 16, textAlign: "center", color: "#ddd", fontSize: 12, animation: a("ffnFadeIn", 300, 1400) }}>
          <Box sx={{ fontSize: 32, animation: "ffnHop 500ms ease-in-out infinite" }}>👏</Box>
          (one guy clapping)
        </Box>
      )}
      {!sad && <Flash delay={500} />}
    </Box>
  );
}

function Tape({ d, title, sad = false }: { d: Data; title: string; sad?: boolean }) {
  return (
    <Box sx={{ ...fill, background: sad ? d.look.bg : "linear-gradient(180deg, #14060a, #000)" }}>
      {sad && <Box sx={{ ...fill, bgcolor: "rgba(0,0,0,.55)" }} />}
      <Box sx={{ ...center, justifyContent: "center", gap: 2 }}>
        <T size={7} max={56} color={d.look.accent} anim={a(sad ? "ffnSag" : "ffnSlam", 600)}>
          {title}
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

function FaceOff({ d, sad = false }: { d: Data; sad?: boolean }) {
  return (
    <Box sx={{ ...fill, background: sad ? d.look.bg : "#000", animation: sad ? undefined : a("ffnShake", 400, 300) }}>
      {sad && <Box sx={{ ...fill, bgcolor: "rgba(0,0,0,.35)" }} />}
      {[d.A, d.B].map((f, i) => (
        <Pic
          key={f.m}
          m={f.m}
          scene="walkout"
          filter={sad ? "saturate(.5)" : "contrast(1.15) saturate(1.1)"}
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
      {sad ? (
        <Box sx={{ position: "absolute", left: "50%", top: "40%" }}>
          {[0, 1, 2].map((i) => (
            <Box key={i} sx={{ position: "absolute", fontSize: vm(6, 40), animation: `ffnFly ${1400 + i * 300}ms ease-in-out infinite`, animationDelay: `${-i * 400}ms`, left: `${(i - 1) * 30}px` }}>
              🪰
            </Box>
          ))}
        </Box>
      ) : (
        <Bolt color={d.look.accent} />
      )}
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "5%", textAlign: "center" }}>
        <T size={12} max={96} color={sad ? "#e8e4c0" : d.look.accent} anim={a(sad ? "ffnSag" : "ffnSlam", 600, 250)} sx={{ textShadow: "0 5px 0 rgba(0,0,0,.6)" }}>
          Face off
        </T>
        {sad && (
          <T size={3.6} max={22} color="#fff" anim={a("ffnFadeIn", 400, 900)} sx={{ mt: 1, letterSpacing: ".1em" }}>
            Loser runs the drunk NFL combine
          </T>
        )}
      </Box>
      {!sad && <Flash delay={250} />}
    </Box>
  );
}

/** Several pictures of the two, one after another, a quarter second each. */
function Montage({ d, n = 8 }: { d: Data; n?: number }) {
  return (
    <Box sx={{ ...fill, bgcolor: "#000" }}>
      {Array.from({ length: n }, (_, i) => {
        const f = i % 2 ? d.B : d.A;
        return (
          <Pic
            key={i}
            m={f.m}
            scene="trailer"
            filter="contrast(1.2) saturate(.8)"
            inner={`ffnPushIn 400ms linear ${i * 190}ms both`}
            sx={{
              inset: 0,
              animation: `ffnFadeIn 1ms linear ${i * 190}ms both`,
              transform: `scale(${1 + (i % 3) * 0.15}) translateX(${(rnd(i) - 0.5) * 12}%)`,
            }}
          />
        );
      })}
      <Letterbox />
      {[0, 3, 6].map((i) => (
        <Flash key={i} delay={i * 190} />
      ))}
    </Box>
  );
}

// --- The championship's intros -----------------------------------------------------------------------------

function champFight(d: Data): Scene[] {
  return [
    {
      dur: 2200,
      el: (
        <Box sx={{ ...fill, background: "radial-gradient(60% 80% at 50% 40%, #3a0a10, #000 70%)" }}>
          <Smoke />
          <Box sx={center}>
            <T size={3.2} max={20} color="#f3b7bf" anim={a("ffnFadeIn", 400)} sx={{ letterSpacing: ".4em", mb: 2 }}>
              Live · Pay-per-view
            </T>
            <T size={13} max={120} color={d.look.accent} anim={a("ffnSlam", 700, 500)} sx={{ textShadow: "0 6px 0 #000" }}>
              Championship
            </T>
            <T size={13} max={120} anim={a("ffnSlam", 700, 850)}>
              Night
            </T>
          </Box>
          <Flash delay={500} />
        </Box>
      ),
    },
    // Long enough to read their stories.
    { dur: 4800, el: <Walkout d={d} f={d.A} side="left" ms={4800} /> },
    { dur: 4800, el: <Walkout d={d} f={d.B} side="right" ms={4800} /> },
    { dur: 3400, el: <Tape d={d} title="Tale of the tape" /> },
    { dur: 2300, el: <FaceOff d={d} /> },
    {
      dur: 2600,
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

function champTrailer(d: Data): Scene[] {
  const card = (lines: string[], dur: number) => ({
    dur,
    el: (
      <Box sx={{ ...center, bgcolor: "#000" }}>
        {lines.map((l, i) => (
          <T key={l} size={6.4} max={50} font={SERIF} anim={a("ffnFadeIn", 600, i * 700)} sx={{ letterSpacing: ".18em", fontWeight: 400, my: 1 }}>
            {l}
          </T>
        ))}
      </Box>
    ),
  });
  const push = (f: Fighter) => ({
    dur: 2700,
    el: (
      <Box sx={{ ...fill, bgcolor: "#000" }}>
        <Pic m={f.m} scene="trailer" tag={idea(f.m, "trailer")} inner={a("ffnPushIn", 2700, 0, "linear")} filter="contrast(1.1) saturate(.75) sepia(.15)" sx={{ inset: 0, animation: a("ffnFadeIn", 500) }} />
        <Box sx={{ ...fill, background: "linear-gradient(180deg, transparent 45%, rgba(0,0,0,.85))" }} />
        <Letterbox />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "15%", textAlign: "center", px: 3, zIndex: 4 }}>
          <T size={4} max={26} font={SERIF} color="#ccc" anim={a("ffnFadeIn", 500, 500)} sx={{ letterSpacing: ".3em", fontWeight: 400 }}>
            One man
          </T>
          <T size={6.4} max={48} font={SERIF} anim={a("ffnFadeIn", 600, 1000)} sx={{ mt: 1, fontWeight: 400, letterSpacing: ".06em", lineHeight: 1.15 }}>
            {f.line.oneMan}
          </T>
        </Box>
      </Box>
    ),
  });
  return [
    card(["This January"], 2000),
    push(d.A),
    push(d.B),
    { dur: 1600, el: <Montage d={d} /> },
    card(["Only one", "lifts the trophy."], 2300),
    {
      dur: 3200,
      el: (
        <Box sx={{ ...center, bgcolor: "#000", gap: 1.5 }}>
          <T
            size={12}
            max={110}
            anim={a("ffnFadeIn", 900)}
            sx={{
              letterSpacing: ".08em",
              background: `linear-gradient(105deg, ${d.look.accent} 0%, #fff7d6 45%, ${d.look.accent} 55%, #8a6a12 100%)`,
              backgroundSize: "300% 100%",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
              animation: `${a("ffnFadeIn", 900)}, ffnShimmer 2.4s linear infinite`,
            }}
          >
            {d.look.title}
          </T>
          <T size={4.4} max={30} anim={a("ffnFadeIn", 600, 700)} sx={{ letterSpacing: ".3em" }}>
            {d.A.m} · {d.B.m}
          </T>
          <T size={2.8} max={16} color="#aaa" anim={a("ffnFadeIn", 600, 1100)} sx={{ letterSpacing: ".3em" }}>
            {d.week} · only on the league site
          </T>
          <Box sx={{ mt: 2, border: "2px solid #ddd", px: 1.5, py: 0.5, display: "flex", gap: 1.5, alignItems: "center", animation: a("ffnFadeIn", 600, 1500) }}>
            <T size={6} max={40}>R</T>
            <Box sx={{ textAlign: "left", fontSize: vm(2.4, 14), lineHeight: 1.3, color: "#ddd", fontFamily: "system-ui" }}>
              RESTRICTED
              <br />
              Strong language, weak benches
            </Box>
          </Box>
        </Box>
      ),
    },
  ];
}

function champPrimetime(d: Data): Scene[] {
  const navy = "linear-gradient(160deg, #0d2257 0%, #0a1639 60%, #050a1c 100%)";
  const colors = [d.look.accent, "#ffffff", "#6bc5ff", "#ff6b6b"];
  const bug = (
    <Box sx={{ position: "absolute", top: 14, left: 14, zIndex: 5, px: 1, py: 0.25, border: "1px solid rgba(255,255,255,.6)", fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, letterSpacing: ".1em", color: "#fff" }}>
      LEAGUE NETWORK
    </Box>
  );
  const player = (f: Fighter, i: number) => ({
    dur: 2700,
    el: (
      <Box sx={{ ...fill, background: navy }}>
        {bug}
        {Array.from({ length: 6 }, (_, k) => (
          <Box key={k} aria-hidden sx={{ position: "absolute", top: `${12 + k * 14}%`, left: 0, width: "30vw", height: 2, background: "linear-gradient(90deg, transparent, #fff)", animation: `ffnStreak ${900 + k * 120}ms linear ${k * 90}ms infinite both` }} />
        ))}
        <Pic
          m={f.m}
          scene="uniform"
          tag={idea(f.m, "uniform")}
          inner={a("ffnPushIn", 2700, 0, "linear")}
          sx={{
            top: "8%",
            height: { xs: "58%", sm: "72%" },
            left: { xs: "14%", sm: i ? "48%" : "10%" },
            width: { xs: "72%", sm: "42%" },
            clipPath: "polygon(0 0, 100% 0, 100% 80%, 50% 100%, 0 80%)",
            animation: a("ffnFadeIn", 400),
          }}
        />
        <Box
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: { xs: "12%", sm: "10%" },
            display: "flex",
            alignItems: "stretch",
            mx: { xs: 1.5, sm: "8%" },
            animation: a("ffnFromL", 500, 400),
          }}
        >
          <Box sx={{ bgcolor: d.look.accent, color: "#0a1639", px: 2, display: "flex", alignItems: "center", fontFamily: DISPLAY, fontWeight: 700, fontSize: vm(6, 44) }}>
            {f.seed}
          </Box>
          <Box sx={{ flex: 1, bgcolor: "rgba(255,255,255,.95)", color: "#0a1639", px: 2, py: 1 }}>
            <T size={7} max={52} color="#0a1639">
              {f.m}
            </T>
            <Box sx={{ fontSize: vm(3, 18), fontWeight: 700, color: "#334", mt: 0.5 }}>
              {statLine(f)}
              {f.proj !== null ? ` · proj ${f.proj.toFixed(2)}` : ""}
            </Box>
          </Box>
        </Box>
      </Box>
    ),
  });
  const pa = d.A.proj ?? 0;
  const pb = d.B.proj ?? 0;
  const share = pa + pb > 0 ? pa / (pa + pb) : 0.5;
  return [
    {
      dur: 2400,
      el: (
        <Box sx={{ ...fill, background: navy }}>
          {bug}
          <Burst x="20%" y="28%" at={300} colors={colors} />
          <Burst x="80%" y="24%" at={700} colors={colors} />
          <Burst x="50%" y="16%" at={1100} colors={colors} />
          <Box sx={center}>
            <T size={13} max={120} anim={a("ffnSlam", 600, 200)} sx={{ fontStyle: "italic" }}>
              Championship
            </T>
            <T size={13} max={120} color={d.look.accent} anim={a("ffnFromR", 500, 600)} sx={{ fontStyle: "italic" }}>
              Sunday
            </T>
            <T size={3.4} max={20} color="#aebfe6" anim={a("ffnFadeIn", 400, 1000)} sx={{ mt: 2, letterSpacing: ".3em" }}>
              {d.week}
            </T>
          </Box>
        </Box>
      ),
    },
    player(d.A, 0),
    player(d.B, 1),
    {
      dur: 3000,
      el: (
        <Box sx={{ ...fill, background: navy }}>
          {bug}
          {[d.A, d.B].map((f, i) => (
            <Pic key={f.m} m={f.m} scene="uniform" sx={{ top: "14%", height: "48%", width: "44%", [i ? "right" : "left"]: "4%", borderRadius: 2, border: `3px solid ${d.look.accent}`, animation: a(i ? "ffnFromR" : "ffnFromL", 500) }} />
          ))}
          <Box sx={{ position: "absolute", left: "6%", right: "6%", top: "66%", textAlign: "center" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", fontFamily: DISPLAY, fontWeight: 700, fontSize: vm(5, 36), animation: a("ffnFadeIn", 400, 400) }}>
              <span>{d.A.proj !== null ? d.A.proj.toFixed(1) : d.A.rec}</span>
              <Box component="span" sx={{ fontSize: vm(2.8, 16), color: "#aebfe6", alignSelf: "center", letterSpacing: ".2em" }}>
                {d.A.proj !== null ? "PROJECTED" : "RECORD"}
              </Box>
              <span>{d.B.proj !== null ? d.B.proj.toFixed(1) : d.B.rec}</span>
            </Box>
            <Box sx={{ mt: 1, height: 14, borderRadius: 7, overflow: "hidden", display: "flex", bgcolor: "#223" }}>
              <Box sx={{ width: `${share * 100}%`, bgcolor: d.look.accent, transformOrigin: "left", animation: a("ffnGrow", 1200, 700) }} />
              <Box sx={{ flex: 1, bgcolor: "#6bc5ff", transformOrigin: "right", animation: a("ffnGrow", 1200, 700) }} />
            </Box>
            <Box sx={{ mt: 1.5, fontSize: vm(3.2, 18), color: "#cdd8f3", animation: a("ffnFadeIn", 400, 1300) }}>
              {d.tape.find((r) => r.label === "All-time")
                ? `All-time: ${d.A.m} ${d.tape.find((r) => r.label === "All-time")!.values[0]}`
                : "First meeting"}
            </Box>
          </Box>
        </Box>
      ),
    },
    {
      dur: 2200,
      el: (
        <Box sx={{ ...center, background: "radial-gradient(60% 60% at 50% 40%, #ffffff, #6b8fd6 30%, #0a1639 70%)" }}>
          <Burst x="25%" y="30%" at={200} colors={colors} />
          <Burst x="75%" y="30%" at={500} colors={colors} />
          <T size={16} max={150} color="#0a1639" anim={a("ffnSlam", 600, 150)} sx={{ fontStyle: "italic", textShadow: "0 0 30px #fff" }}>
            Kickoff
          </T>
        </Box>
      ),
    },
  ];
}

function champVs(d: Data): Scene[] {
  const red = "#e53935";
  const blue = "#1e88e5";
  const everyone = d.everyone.slice(0, 12);
  const at = (m: string) => everyone.indexOf(m);
  const cell = (i: number) => ({ left: `${(i % 4) * 25}%`, top: `${Math.floor(i / 4) * 33.333}%` });
  const pa = d.A.proj ?? 1;
  const pb = d.B.proj ?? 1;
  const hp = (p: number) => `${Math.round((p / Math.max(pa, pb)) * 100)}%`;
  return [
    {
      dur: 3200,
      el: (
        <Box sx={{ ...fill, background: "linear-gradient(180deg, #1a0633, #05010c)" }}>
          <Box sx={{ position: "absolute", top: "5%", left: 0, right: 0, textAlign: "center" }}>
            <T size={7} max={52} color="#ffeb3b" anim={a("ffnSlam", 500)} sx={{ fontStyle: "italic", textShadow: "3px 3px 0 #d81b60" }}>
              Select your fighter
            </T>
          </Box>
          <Box sx={{ position: "absolute", left: "50%", top: "52%", transform: "translate(-50%, -50%)", width: "min(86vw, 74vh)", aspectRatio: "4 / 3" }}>
            {everyone.map((m, i) => (
              <Face key={m} manager={m} sx={{ position: "absolute", ...cell(i), width: "24%", height: "31%", m: "0.5%", border: "2px solid #3a2a5a", fontSize: "5vmin", filter: "saturate(.7)" }} />
            ))}
            {[
              [d.A.m, red, "P1", 900],
              [d.B.m, blue, "P2", 1700],
            ].map(([m, color, label, delay]) =>
              at(m as string) < 0 ? null : (
                <Box
                  key={label as string}
                  sx={{
                    position: "absolute",
                    ...cell(at(m as string)),
                    width: "24%",
                    height: "31%",
                    m: "0.5%",
                    border: `4px solid ${color}`,
                    boxShadow: `0 0 18px ${color}`,
                    animation: `${a("ffnFadeIn", 100, delay as number)}, ffnHop 300ms ease-in-out ${delay}ms 2`,
                  }}
                >
                  <Box sx={{ position: "absolute", top: -14, left: -4, bgcolor: color as string, color: "#fff", fontFamily: DISPLAY, fontWeight: 700, fontSize: 12, px: 0.75 }}>{label}</Box>
                </Box>
              ),
            )}
          </Box>
          <Box sx={{ position: "absolute", bottom: "4%", left: "5%", right: "5%", display: "flex", justifyContent: "space-between" }}>
            <T size={5} max={36} color={red} anim={a("ffnFromL", 400, 900)}>
              P1 {d.A.m}
            </T>
            <T size={5} max={36} color={blue} anim={a("ffnFromR", 400, 1700)}>
              {d.B.m} P2
            </T>
          </Box>
        </Box>
      ),
    },
    {
      dur: 3400,
      el: (
        <Box sx={{ ...fill, bgcolor: "#000" }}>
          <Box sx={{ ...fill, background: `linear-gradient(135deg, ${red}, #400)`, clipPath: "polygon(0 0, 58% 0, 42% 100%, 0 100%)", animation: a("ffnFromL", 400) }}>
            <Pic m={d.A.m} scene="fighter" tag={idea(d.A.m, "fighter")} sx={{ left: "4%", top: "16%", width: "40%", height: "66%" }} />
          </Box>
          <Box sx={{ ...fill, background: `linear-gradient(225deg, ${blue}, #012)`, clipPath: "polygon(58% 0, 100% 0, 100% 100%, 42% 100%)", animation: a("ffnFromR", 400) }}>
            <Pic m={d.B.m} scene="fighter" tag={idea(d.B.m, "fighter")} sx={{ right: "4%", top: "16%", width: "40%", height: "66%" }} />
          </Box>
          {/* Health bars: this week's projections. */}
          <Box sx={{ position: "absolute", top: "4%", left: "4%", right: "4%", display: "flex", gap: "4%", alignItems: "center" }}>
            {[pa, pb].map((p, i) => (
              <Box key={i} sx={{ flex: 1, height: 16, border: "2px solid #fff", bgcolor: "#300", display: "flex", justifyContent: i ? "flex-start" : "flex-end" }}>
                <Box sx={{ width: hp(p), bgcolor: "#ffeb3b", transformOrigin: i ? "left" : "right", animation: a("ffnGrow", 900, 500) }} />
              </Box>
            ))}
          </Box>
          <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "5%", display: "flex", justifyContent: "space-between", px: "4%" }}>
            <T size={8} max={64} anim={a("ffnFromL", 400, 300)} sx={{ fontStyle: "italic", textShadow: "4px 4px 0 #000" }}>
              {d.A.m}
            </T>
            <T size={8} max={64} anim={a("ffnFromR", 400, 300)} sx={{ fontStyle: "italic", textShadow: "4px 4px 0 #000" }}>
              {d.B.m}
            </T>
          </Box>
          <Box sx={center}>
            <T size={24} max={220} color="#ffeb3b" anim={`${a("ffnSlam", 600, 600)}, ffnShake 300ms linear 1100ms 2`} sx={{ fontStyle: "italic", textShadow: "0 0 20px #ff5722, 6px 6px 0 #b71c1c" }}>
              VS
            </T>
          </Box>
          <Flash delay={600} />
        </Box>
      ),
    },
    {
      dur: 2200,
      el: (
        <Box sx={{ ...fill, background: "linear-gradient(180deg, #1a0633, #05010c)", display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: "center", justifyContent: "center", gap: "4vmin", px: 3 }}>
          {[d.A, d.B].map((f, i) => (
            <Box key={f.m} sx={{ border: `3px solid ${i ? blue : red}`, bgcolor: "rgba(0,0,0,.5)", p: 2, width: "min(80vw, 420px)", animation: a("ffnSlam", 450, i * 500) }}>
              <Box sx={{ fontFamily: DISPLAY, fontSize: vm(3, 18), color: i ? blue : red, letterSpacing: ".2em" }}>{f.m} · SPECIAL MOVE</Box>
              <T size={5} max={34} sx={{ mt: 0.5, fontStyle: "italic" }}>
                {f.line.hype}
              </T>
            </Box>
          ))}
        </Box>
      ),
    },
    {
      dur: 2200,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          <T size={6} max={44} color="#fff" anim={`ffnFadeInOut 900ms linear both`} sx={{ letterSpacing: ".3em" }}>
            Final round
          </T>
          <T size={22} max={200} color="#ffeb3b" anim={`${a("ffnSlam", 500, 900)}, ffnShake 300ms linear 1400ms 2`} sx={{ fontStyle: "italic", textShadow: "6px 6px 0 #b71c1c" }}>
            Fight!
          </T>
          <Flash delay={900} />
        </Box>
      ),
    },
  ];
}

// --- The Toilet Bowl's intros ------------------------------------------------------------------------------

function toiletNature(d: Data): Scene[] {
  const sub = (text: string, delay = 600) => (
    <Box sx={{ position: "absolute", left: "6%", right: "6%", bottom: "8%", textAlign: "center", fontFamily: SERIF, fontStyle: "italic", fontSize: vm(4.6, 30), color: "#fff", textShadow: "0 2px 6px #000, 0 0 2px #000", animation: a("ffnFadeIn", 700, delay), zIndex: 4 }}>
      {text}
    </Box>
  );
  const specimen = (f: Fighter) => ({
    dur: 3400,
    el: (
      <Box sx={{ ...fill, bgcolor: "#000" }}>
        <Pic m={f.m} scene="nature" tag={idea(f.m, "nature")} inner={a("ffnPanL", 3400, 0, "linear")} filter="sepia(.35) saturate(1.2) contrast(1.05)" sx={{ inset: 0, animation: a("ffnFadeIn", 600) }} />
        <Box sx={{ ...fill, background: "radial-gradient(90% 90% at 50% 45%, transparent 55%, rgba(0,0,0,.7))" }} />
        <Box sx={{ position: "absolute", top: 16, left: 16, fontFamily: SERIF, color: "#f2e6c9", fontSize: vm(2.8, 16), letterSpacing: ".12em", textTransform: "uppercase", animation: a("ffnFadeIn", 500, 300), zIndex: 4 }}>
          {f.m} · {f.hasRec ? `${f.rec} · ` : ""}habitat: the bottom of the standings
        </Box>
        {sub(`Here we see ${f.line.species}`)}
      </Box>
    ),
  });
  return [
    {
      dur: 2600,
      el: (
        <Box sx={{ ...center, background: "radial-gradient(70% 70% at 50% 50%, #2b2414, #000 80%)" }}>
          <Box sx={{ fontFamily: SERIF, fontSize: vm(11, 90), color: "#f2e6c9", animation: a("ffnFadeIn", 1200) }}>The Toilet Bowl</Box>
          <Box sx={{ fontFamily: SERIF, fontStyle: "italic", fontSize: vm(4, 26), color: "#cbbd98", mt: 1.5, animation: a("ffnFadeIn", 900, 900) }}>
            A nature documentary
          </Box>
        </Box>
      ),
    },
    specimen(d.A),
    specimen(d.B),
    {
      dur: 3600,
      el: (
        <Box sx={{ ...fill, background: "linear-gradient(180deg, #3b5a2a, #1e2d14)" }}>
          {[d.A, d.B].map((f, i) => (
            <Face key={f.m} manager={f.m} sx={{ position: "absolute", top: "22%", [i ? "right" : "left"]: "8%", width: "30vmin", height: "30vmin", borderRadius: "50%", border: "4px solid #f2e6c9", fontSize: "12vmin", transform: i ? "scaleX(-1)" : undefined, animation: a("ffnFadeIn", 600, i * 300) }} />
          ))}
          <Box sx={{ position: "absolute", left: "50%", top: "30%", transform: "translateX(-50%)", fontSize: vm(18, 140), animation: `ffnPulse 1.8s ease-in-out infinite` }}>🚽</Box>
          {sub("Only one will escape. The other… runs the drunk combine.", 500)}
        </Box>
      ),
    },
    {
      dur: 2200,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          <Box sx={{ fontFamily: SERIF, fontSize: vm(8, 64), color: "#f2e6c9", animation: a("ffnFadeInOut", 2200) }}>
            🚽 {d.week}
          </Box>
        </Box>
      ),
    },
  ];
}

function toiletHorror(d: Data): Scene[] {
  const red = "#d50000";
  const flash = (f: Fighter) => ({
    dur: 1600,
    el: (
      <Box sx={{ ...fill, bgcolor: "#000" }}>
        <Pic m={f.m} scene="mugshot" tag={idea(f.m, "mugshot")} filter="grayscale(.5) sepia(.4) hue-rotate(50deg) contrast(1.4) brightness(.8)" sx={{ inset: 0, animation: "ffnGlitch 700ms steps(2) infinite" }} />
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
      dur: 2600,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          <Box sx={{ position: "absolute", top: 0, left: "20%", right: "20%", height: 6, bgcolor: "#e8ffe8", boxShadow: "0 0 60px 20px rgba(200,255,200,.35)", animation: "ffnFlicker 1.3s linear infinite" }} />
          <Box sx={{ fontFamily: "'Courier New', monospace", fontSize: vm(4.4, 30), color: red, letterSpacing: ".1em", textTransform: "uppercase", animation: "ffnType 1800ms steps(40) 300ms both", whiteSpace: "nowrap" }}>
            Somewhere at the bottom of the standings…
          </Box>
        </Box>
      ),
    },
    flash(d.A),
    flash(d.B),
    {
      dur: 3700,
      el: (
        <Box sx={{ ...center, bgcolor: "#000" }}>
          {beats.map((b, i) => (
            <T
              key={b}
              size={i === 3 ? 20 : 11}
              max={i === 3 ? 180 : 90}
              color={i === 3 ? red : "#eee"}
              anim={i === 3 ? `${a("ffnSlam", 400, 2700)}, ffnShake 300ms linear 3100ms 2` : `ffnFadeInOut 850ms linear ${i * 900}ms both`}
              sx={{ position: "absolute", letterSpacing: ".04em", textShadow: i === 3 ? "0 0 30px #500" : undefined }}
            >
              {b}
            </T>
          ))}
        </Box>
      ),
    },
    {
      dur: 2800,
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

function toiletSadFight(d: Data): Scene[] {
  return [
    {
      dur: 2400,
      el: (
        <Box sx={{ ...fill, background: d.look.bg }}>
          <Box sx={{ ...fill, bgcolor: "rgba(0,0,0,.45)" }} />
          <Box sx={{ position: "absolute", top: 0, left: "50%", height: "22%", width: 2, bgcolor: "#222", transformOrigin: "50% 0", animation: "ffnSwing 2.4s ease-in-out infinite" }}>
            <Box sx={{ position: "absolute", bottom: -24, left: -15, fontSize: 30 }}>💡</Box>
          </Box>
          <Box sx={center}>
            <T size={3.2} max={20} color="#e8e4c0" anim={a("ffnFadeIn", 500)} sx={{ letterSpacing: ".3em", mb: 2 }}>
              Live… from a gas station bathroom
            </T>
            <T size={12} max={110} color="#e8e4c0" anim={a("ffnSag", 1200, 500)} sx={{ textShadow: "0 5px 0 rgba(0,0,0,.5)" }}>
              {d.look.title}
            </T>
          </Box>
        </Box>
      ),
    },
    { dur: 2800, el: <Walkout d={d} f={d.A} side="left" sad /> },
    { dur: 2800, el: <Walkout d={d} f={d.B} side="right" sad /> },
    { dur: 3400, el: <Tape d={d} title="Tale of the stank" sad /> },
    { dur: 2600, el: <FaceOff d={d} sad /> },
  ];
}

function toiletCombine(d: Data): Scene[] {
  const turf = "repeating-linear-gradient(90deg, transparent 0 11vw, rgba(255,255,255,.55) 11vw calc(11vw + 3px)), linear-gradient(180deg, #2f7d32, #1a531e)";
  const prospect = (f: Fighter, i: number) => ({
    dur: 3500,
    el: (
      <Box sx={{ ...fill, background: turf }}>
        <Pic
          m={f.m}
          scene="combine"
          tag={idea(f.m, "combine")}
          inner={a("ffnPushIn", 3500, 0, "linear")}
          sx={{ top: "6%", left: { xs: "12%", sm: "5%" }, width: { xs: "76%", sm: "40%" }, height: { xs: "44%", sm: "86%" }, border: "4px solid #fff", borderRadius: 1, animation: a("ffnFromL", 500) }}
        />
        <Box sx={{ position: "absolute", top: { xs: "52%", sm: "8%" }, left: { xs: "6%", sm: "50%" }, right: "5%", bgcolor: "rgba(0,0,0,.72)", p: 2, borderRadius: 1, animation: a("ffnFromR", 500, 200) }}>
          <Box sx={{ fontFamily: DISPLAY, fontSize: vm(2.8, 16), letterSpacing: ".2em", color: d.look.accent }}>PROSPECT #{i + 1}</Box>
          <T size={8} max={60}>
            {f.m}
          </T>
          {measurables(f.m).map(([label, value, bar], k) => (
            <Box key={label} sx={{ mt: 1 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: vm(3, 17), fontWeight: 700, animation: a("ffnFadeIn", 300, 500 + k * 350) }}>
                <span>{label}</span>
                <span>{value}</span>
              </Box>
              <Box sx={{ height: 6, bgcolor: "rgba(255,255,255,.2)", mt: 0.25 }}>
                <Box sx={{ height: "100%", width: `${bar * 100}%`, bgcolor: d.look.accent, transformOrigin: "left", animation: a("ffnGrow", 700, 600 + k * 350) }} />
              </Box>
            </Box>
          ))}
          <Box sx={{ mt: 1.5, fontSize: vm(3, 17), fontStyle: "italic", color: "#ddd", animation: a("ffnFadeIn", 400, 2000) }}>
            Scouting report: {f.line.roast.toLowerCase()}.
          </Box>
        </Box>
      </Box>
    ),
  });
  return [
    {
      dur: 2400,
      el: (
        <Box sx={{ ...center, background: turf }}>
          <Box sx={{ fontSize: vm(16, 120), animation: `${a("ffnSlam", 500)}, ffnPulse 500ms steps(2) 500ms infinite` }}>⏱️</Box>
          <T size={10} max={90} anim={a("ffnSlam", 600, 300)} sx={{ mt: 1, textShadow: "0 4px 0 rgba(0,0,0,.4)" }}>
            Drunk NFL Combine
          </T>
          <T size={4} max={26} color={d.look.accent} anim={a("ffnFadeIn", 400, 900)} sx={{ mt: 1, letterSpacing: ".3em" }}>
            Prospect preview
          </T>
        </Box>
      ),
    },
    prospect(d.A, 0),
    prospect(d.B, 1),
    {
      dur: 2800,
      el: (
        <Box sx={{ ...fill, background: turf }}>
          {[d.A, d.B].map((f, i) => (
            <Pic key={f.m} m={f.m} scene="combine" sx={{ top: "10%", height: "50%", width: "40%", [i ? "right" : "left"]: "6%", border: "4px solid #fff", animation: a(i ? "ffnFromR" : "ffnFromL", 450) }} />
          ))}
          <Box sx={{ position: "absolute", left: "50%", top: "28%", transform: "translateX(-50%)", fontSize: vm(14, 110) }}>🍺</Box>
          <Box sx={{ position: "absolute", left: "5%", right: "5%", bottom: "12%", textAlign: "center" }}>
            <T size={6.4} max={48} anim={a("ffnFromB", 500, 400)} sx={{ textShadow: "0 3px 0 rgba(0,0,0,.5)" }}>
              One of them runs it drunk
            </T>
            <T size={4} max={28} color={d.look.accent} anim={a("ffnFadeIn", 400, 1200)} sx={{ mt: 1, letterSpacing: ".2em" }}>
              {d.week} decides who
            </T>
          </Box>
        </Box>
      ),
    },
  ];
}

const SCRIPTS: Record<Picks["champIntro"] | Picks["toiletIntro"], (d: Data) => Scene[]> = {
  fight: champFight,
  trailer: champTrailer,
  primetime: champPrimetime,
  vs: champVs,
  nature: toiletNature,
  horror: toiletHorror,
  sadfight: toiletSadFight,
  combine: toiletCombine,
};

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
  const picks = usePicks();
  const { state } = useBeta();
  const projection = useTeamProjection();
  const [x, y] = final.teams;
  const tape = useTape(final, [x.manager, y.manager]);
  const fighter = (t: typeof x): Fighter => ({
    m: t.manager,
    rec: recordOf(t),
    hasRec: t.wins + t.losses + t.ties > 0,
    seed: t.seed,
    pf: t.pointsFor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    proj: projection(final.week, t.manager)?.total ?? null,
    line: linesOf(t.manager),
  });
  return {
    final,
    look: lookOf(final, picks),
    A: fighter(x),
    B: fighter(y),
    week: state ? weekName(state, final.week) : `Week ${final.week}`,
    tape,
    everyone: state ? Object.keys(state.teams) : [x.manager, y.manager],
  };
}

export default function FinalsIntro({ final, onDone }: { final: Final; onDone: () => void }) {
  const picks = usePicks();
  const d = useIntroData(final);
  const style = final.kind === "champ" ? picks.champIntro : picks.toiletIntro;
  const [closing, setClosing] = useState(false);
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
        right: "var(--ffn-picker-w, 0px)",
        zIndex: 2000,
        bgcolor: "#000",
        color: "#fff",
        overflow: "hidden",
        animation: closing ? "ffnFadeOut 350ms both" : "ffnFadeIn 250ms both",
      }}
    >
      <FxStyles />
      {/* Keyed by the style, so a different pick in the dev picker starts over. */}
      <Timeline key={style} scenes={SCRIPTS[style](d)} onEnd={finish} />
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

