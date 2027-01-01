"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import Box from "@mui/material/Box";
import { a, Bolt, center, fill, Flash, Pic, Smoke, Spot, T as Plain, vm, type Data, type Scene } from "./intro-parts";
import { DISPLAY, Face, stakesOf } from "./look";
import type { Cues } from "./sound";

// The 2026 finals' own intros, a minute or more each: the announcer tells how Matthew and Ethan got to the
// Championship, and how Chris and Andrew got to the Toilet Bowl. Every scene waits on his words, so its times
// come from the recording (RECORDED in ./sound). The facts are from the season's own data (src/content): Gibbs's and
// Smith-Njigba's points are through Week 16, each already the most in a season at his position since 2022.

/** Words, bigger on a wide screen, where the room is. */
const T = ({ sx, wide = 1.4, ...p }: ComponentProps<typeof Plain> & { wide?: number }) => (
  <Plain {...p} sx={[{ [WIDE]: { fontSize: vm(p.size * wide, p.max * 2.4) } }, ...(Array.isArray(sx) ? sx : [sx])]} />
);
const WIDE = "@media (min-aspect-ratio: 8/5)";

const GOLD = "#ffd166";
const RED = "#d50000";

const STARS = {
  gibbs: {
    name: "Jahmyr Gibbs",
    img: "https://a.espncdn.com/i/headshots/nfl/players/full/4429795.png",
    color: "#0076B6",
    points: 402.5,
    what: "The most ever by a running back",
  },
  jsn: {
    name: "Jaxon Smith-Njigba",
    img: "https://a.espncdn.com/i/headshots/nfl/players/full/4430878.png",
    color: "#3f8f1f",
    points: 314.96,
    what: "The most ever by a receiver",
  },
} as const;
type Star = (typeof STARS)[keyof typeof STARS];

/** A number counting up to `to`, from `delay` ms in. */
function CountUp({ to, delay, ms = 1100, digits = 2 }: { to: number; delay: number; ms?: number; digits?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const t0 = performance.now() + delay;
    let id = 0;
    const tick = () => {
      const x = Math.min(1, Math.max(0, (performance.now() - t0) / ms));
      if (el.current) el.current.textContent = (to * (1 - (1 - x) ** 3)).toFixed(digits);
      if (x < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [to, delay, ms, digits]);
  return <span ref={el}>{(0).toFixed(digits)}</span>;
}

/** Shakes everything in it when something lands. */
const Jolt = ({ at, children }: { at: number; children: ReactNode }) => (
  <Box sx={{ ...fill, animation: `ffnShake 380ms linear ${at}ms 2` }}>{children}</Box>
);

const Vignette = () => (
  <Box aria-hidden sx={{ ...fill, background: "radial-gradient(75% 75% at 50% 45%, transparent 35%, rgba(0,0,0,.88))" }} />
);

/** Words that land one after another, `gap` ms apart. */
function Words({ words, at, gap, size, max, color = "#fff" }: { words: string[]; at: number; gap: number; size: number; max: number; color?: string }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "inherit", columnGap: "0.3em", fontSize: vm(size, max) }}>
      {words.map((w, i) => (
        <T key={i} size={size} max={max} color={color} anim={a("ffnSlam", 420, at + i * gap)} sx={{ textShadow: "0 5px 0 rgba(0,0,0,.6)" }}>
          {w}
        </T>
      ))}
    </Box>
  );
}

// --- The Championship -------------------------------------------------------------------------------------------

/** A star's entrance: his name, then the record he's set. */
function StarScene({ star, lead, leadAt, nameAt, statAt }: { star: Star; lead: string; leadAt: number; nameAt: number; statAt: number }) {
  return (
    <Box sx={{ ...fill, background: `radial-gradient(80% 90% at 50% 40%, ${star.color}, #03060a 78%)` }}>
      <Jolt at={nameAt}>
        <Spot x="25%" />
        <Spot x="75%" />
        <Smoke />
        <Box sx={{ position: "absolute", left: 0, right: 0, top: "9%", textAlign: "center", px: 2 }}>
          <T size={4.6} max={34} color="#dfe8ef" anim={`ffnFadeInOut ${Math.max(900, nameAt - leadAt + 250)}ms linear ${leadAt}ms both`} sx={{ letterSpacing: ".16em" }}>
            {lead}
          </T>
        </Box>
        <Box
          component="img"
          src={star.img}
          alt={star.name}
          sx={{
            position: "absolute",
            left: "50%",
            bottom: { xs: "34%", sm: "26%" },
            width: { xs: "112vmin", sm: "98vmin" },
            ml: { xs: "-56vmin", sm: "-49vmin" },
            filter: "drop-shadow(0 0 40px rgba(0,0,0,.7)) contrast(1.08)",
            animation: a("ffnFromB", 500, nameAt - 80),
          }}
        />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "46%", background: "linear-gradient(0deg, #03060a 45%, transparent)" }} />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: { xs: "11%", sm: "6%" }, textAlign: "center", px: 2 }}>
          <T size={11.5} max={108} anim={a("ffnSlam", 520, nameAt)} sx={{ textShadow: "0 6px 0 rgba(0,0,0,.6)" }}>
            {star.name}
          </T>
          <Box sx={{ mt: 1.5, animation: a("ffnFadeIn", 300, statAt) }}>
            <T size={9} max={76} color={GOLD} sx={{ display: "inline-block", fontVariantNumeric: "tabular-nums" }}>
              <CountUp to={star.points} delay={statAt} /> points
            </T>
            <T size={3.8} max={26} color="#fff" sx={{ mt: 1, letterSpacing: ".1em" }}>
              {star.what} in league history
            </T>
          </Box>
        </Box>
      </Jolt>
      <Flash delay={nameAt} />
    </Box>
  );
}

/** A finalist's own walkout: what he's done, his title, his name. */
function Crowning({ m, side, kicker, statAt, stat, title, titleAt, gap = 430, nameAt, ms }: { m: string; side: "left" | "right"; kicker: string; statAt: number; stat: string; title: string[]; titleAt: number; gap?: number; nameAt: number; ms: number }) {
  const left = side === "left";
  return (
    <Box sx={{ ...fill, background: "radial-gradient(70% 90% at 50% 30%, #3a0f16, #000 74%)" }}>
      <Jolt at={nameAt}>
        <Spot x={left ? "28%" : "72%"} />
        <Smoke />
        <Pic
          m={m}
          scene="walkout"
          inner={a("ffnPushIn", ms, 0, "linear")}
          filter="contrast(1.1)"
          sx={{
            top: { xs: "7%", sm: "6%" },
            height: { xs: "52%", sm: "88%" },
            width: { xs: "84%", sm: "44%" },
            left: { xs: "8%", sm: left ? "4%" : "52%" },
            borderRadius: 2,
            border: `3px solid ${GOLD}`,
            boxShadow: `0 0 60px ${GOLD}66`,
            animation: a(left ? "ffnFromL" : "ffnFromR", 600),
          }}
        />
        <Box
          sx={{
            position: "absolute",
            top: { xs: "61%", sm: "50%" },
            transform: { sm: "translateY(-50%)" },
            left: { xs: "3%", sm: left ? "51%" : "2%" },
            right: { xs: "3%", sm: left ? "2%" : "51%" },
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <T size={4} max={28} color="#f3b7bf" anim={a("ffnFadeIn", 300, statAt)} sx={{ letterSpacing: ".14em" }}>
            {kicker}
          </T>
          <T size={9} max={84} color="#fff" anim={a("ffnSlam", 450, statAt + 250)} sx={{ my: 1 }}>
            {stat}
          </T>
          <Box sx={{ justifyContent: "center", display: "flex" }}>
            <Words words={title} at={titleAt} gap={gap} size={8} max={70} color={GOLD} />
          </Box>
          <T size={17} max={150} wide={1.05} anim={`${a("ffnSlam", 600, nameAt)}, ffnPulse 1s ease-in-out ${nameAt + 700}ms infinite`} sx={{ mt: 1.5, textShadow: `0 0 40px ${GOLD}88, 0 7px 0 rgba(0,0,0,.6)` }}>
            {m}
          </T>
        </Box>
      </Jolt>
      <Flash delay={nameAt} />
    </Box>
  );
}

/** Matthew's four seasons before this one. */
const PAST = [
  ["2022", "6-8"],
  ["2023", "6-8"],
  ["2024", "4-10"],
  ["2025", "4-10"],
];

// --- The Championship, told as a story ------------------------------------------------------------------------

/** The story's own pictures, made for it. */
const SHOTS = {
  lockerRoom: "/finals/matthew-locker-room.webp",
  rain: "/finals/matthew-rain.webp",
  gym: "/finals/matthew-gym.webp",
  confetti: "/finals/ethan-confetti.webp",
  emptyCase: "/finals/ethan-empty-case.webp",
  faceOff: "/finals/face-off.webp",
} as const;

/** What the story shows, to fetch as it opens. */
export const STORY_PICTURES = [...Object.values(STARS).map((s) => s.img), ...Object.values(SHOTS)];

const SIDE = "@media (min-aspect-ratio: 1/1)";

/** One of the shots, pushing in slowly: on its side of a wide screen with the words on the other, above them on a phone. */
function Shot({ src, alt, side, ms, sx, children }: { src: string; alt: string; side: "left" | "right"; ms: number; sx?: object; children?: ReactNode }) {
  const other = side === "left" ? "right" : "left";
  return (
    <Box sx={{ ...fill, bgcolor: "#000", ...sx }}>
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "60%",
          overflow: "hidden",
          maskImage: "linear-gradient(180deg, #000 72%, transparent)",
          [SIDE]: { height: "100%", [side]: 0, [other]: "42%", maskImage: `linear-gradient(to ${other}, #000 68%, transparent)` },
        }}
      >
        <Box role="img" aria-label={alt} sx={{ ...fill, background: `url("${src}") center 25% / cover`, animation: a("ffnPushIn", ms, 0, "linear") }} />
      </Box>
      <Box
        sx={{
          position: "absolute",
          top: "56%",
          bottom: "3%",
          left: "4%",
          right: "4%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          [SIDE]: { top: 0, bottom: 0, [side]: "54%", [other]: "2%" },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

/** One line of a past: a big word or number, and what it was. */
const Scar = ({ big, small, at, color = "#ff5252" }: { big: string; small: string; at: number; color?: string }) => (
  <Box sx={{ my: "2.2vmin", animation: a("ffnSlam", 420, at) }}>
    <T size={8} max={76} wide={1.2} color={color}>
      {big}
    </T>
    <T size={3.5} max={25} wide={1} color="#ccc" sx={{ mt: 0.5, letterSpacing: ".04em" }}>
      {small}
    </T>
  </Box>
);

export function champStory(d: Data, { scenes, at }: Cues): Scene[] {
  const els: ReactNode[] = [
    <Box key="two" sx={{ ...fill, bgcolor: "#000" }}>
      {[d.A, d.B].map((f, i) => (
        <Pic
          key={f.m}
          m={f.m}
          scene="portrait"
          filter="grayscale(1) brightness(.5) contrast(1.15)"
          sx={{ top: 0, bottom: 0, width: "50%", [i ? "right" : "left"]: 0, animation: a("ffnFadeIn", 1400, i ? at.q2 + 1900 : at.q2) }}
        />
      ))}
      <Vignette />
      <Box sx={center}>
        <T size={6} max={52} anim={`ffnFadeInOut ${at.q2 - at.q1}ms linear ${at.q1}ms both`}>
          A story about two men
        </T>
      </Box>
      {["Could never win", "Could never finish"].map((t, i) => (
        <Box key={t} sx={{ position: "absolute", bottom: "14%", width: "50%", [i ? "right" : "left"]: 0, textAlign: "center", px: 1 }}>
          <T size={5.4} max={48} anim={a("ffnFadeIn", 600, i ? at.q2 + 2200 : at.q2 + 300)} sx={{ textShadow: "0 0 20px #000" }}>
            {t}
          </T>
        </Box>
      ))}
    </Box>,

    <Shot key="bottom" src={SHOTS.lockerRoom} alt={`${d.A.m}, alone in the locker room`} side="left" ms={scenes[1]}>
      <T size={12} max={110} anim={a("ffnSlam", 500, at.r1 + 500)}>
        Bottom feeder
      </T>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "6vmin", rowGap: "1.6vmin", mt: "3vmin" }}>
        {PAST.map(([year, rec], i) => (
          <Box key={year} sx={{ animation: a("ffnSlam", 420, at.r2 + (i * (at.r3 - at.r2 - 400)) / 4) }}>
            <T size={3.2} max={24} wide={1.1} color="#999">
              {year}
            </T>
            <T size={9} max={92} wide={1.3} color="#ff5252">
              {rec}
            </T>
          </Box>
        ))}
      </Box>
      <T size={5} max={46} wide={1.2} color="#ddd" anim={a("ffnSlam", 420, at.r3 + 700)} sx={{ mt: "3vmin" }}>
        Playoff games: 0
      </T>
    </Shot>,

    <Shot key="scars" src={SHOTS.rain} alt={`${d.A.m}, leaving the stadium in the rain`} side="right" ms={scenes[2]}>
      <Scar big="Evans for Levis" small="2023: 139.85 points for 16.64" at={at.f1} />
      <Scar big="Eight straight losses" small="2024, Weeks 2 to 9" at={at.f2} />
      <Scar big="Lost by 97.54" small="2025: the worst beating in league history" at={at.f3} />
    </Shot>,

    <Box key="turn" sx={{ ...fill, bgcolor: "#000" }}>
      <Shot src={SHOTS.gym} alt={`${d.A.m}, training at sunrise`} side="left" ms={scenes[3]} sx={{ animation: a("ffnFadeIn", 900, at.v1) }}>
        <T size={9} max={80} anim={`ffnFadeInOut ${at.v2 - at.v1}ms linear ${at.v1}ms both`}>
          And then… 2026
        </T>
      </Shot>
      <Box sx={{ ...fill, animation: a("ffnFadeIn", 200, at.v3) }}>
        <Jolt at={at.v3 + 900}>
          <Pic m={d.A.m} scene="portrait" inner={a("ffnPushIn", scenes[3] - at.v3, at.v3, "linear")} filter="contrast(1.2)" sx={{ inset: 0 }} />
          <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 8%, transparent 55%)" }} />
          <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "8%", textAlign: "center" }}>
            <T size={18} max={160} color={GOLD} anim={a("ffnSlam", 500, at.v3 + 900)} sx={{ textShadow: "0 0 40px #000, 0 6px 0 rgba(0,0,0,.6)" }}>
              A monster
            </T>
          </Box>
        </Jolt>
      </Box>
      {/* Gibbs, until "the bottom feeder became a monster". */}
      <Box sx={{ ...fill, animation: `ffnFadeOut 250ms linear ${at.v3}ms both` }}>
        <Box sx={{ ...fill, background: `radial-gradient(80% 90% at 50% 40%, ${STARS.gibbs.color}, #03060a 78%)`, animation: a("ffnFadeIn", 300, at.v2) }}>
          <Spot x="25%" />
          <Spot x="75%" />
          <Box component="img" src={STARS.gibbs.img} alt={STARS.gibbs.name} sx={{ position: "absolute", left: "50%", bottom: { xs: "34%", sm: "26%" }, width: { xs: "112vmin", sm: "98vmin" }, transform: "translateX(-50%)", filter: "drop-shadow(0 0 40px rgba(0,0,0,.7)) contrast(1.08)" }} />
          <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "46%", background: "linear-gradient(0deg, #03060a 45%, transparent)" }} />
          <Box sx={{ position: "absolute", left: 0, right: 0, bottom: { xs: "14%", sm: "8%" }, textAlign: "center", px: 2 }}>
            <T size={11.5} max={108} anim={a("ffnSlam", 450, at.v2 + 600)} sx={{ textShadow: "0 6px 0 rgba(0,0,0,.6)" }}>
              {STARS.gibbs.name}
            </T>
            <T size={4} max={28} color={GOLD} anim={a("ffnFadeIn", 300, at.v2 + 1000)} sx={{ mt: 1 }}>
              402.50 points: the most ever by a running back
            </T>
          </Box>
        </Box>
      </Box>
      <Flash delay={at.v2} />
      <Flash delay={at.v3 + 900} />
    </Box>,

    <Crowning key="top" m={d.A.m} side="left" kicker="Best regular season ever" stat={d.A.rec} statAt={at.w1} title={["From the bottom", "to the top"]} titleAt={at.w2} gap={1200} nameAt={at.wn} ms={scenes[4]} />,

    <Box key="ethan" sx={{ ...fill, bgcolor: "#000" }}>
      <Pic m={d.B.m} scene="portrait" inner={a("ffnPushIn", at.h2, 0, "linear")} filter="contrast(1.15)" sx={{ inset: 0, animation: a("ffnFadeIn", 700) }} />
      <Vignette />
      <Shot src={SHOTS.confetti} alt={`${d.B.m}, in someone else's confetti`} side="right" ms={scenes[5]} sx={{ animation: a("ffnFadeIn", 350, at.h2 - 250) }}>
        <T size={12} max={110} color={GOLD} anim={a("ffnFadeIn", 600, at.h2)}>
          Always good
        </T>
        <T size={12} max={110} color="#ff5252" anim={a("ffnSlam", 500, at.h2 + 1300)} sx={{ mt: "3vmin" }}>
          Never good enough
        </T>
      </Shot>
    </Box>,

    <Shot key="close" src={SHOTS.emptyCase} alt={`${d.B.m}, at an empty trophy case`} side="right" ms={scenes[6]}>
      <Scar big="2024: 9-5" small="Out in his first playoff game, 117.60 to 80.87" at={at.i1} />
      <Scar big="2025: most points" small="Out in his first playoff game, 98.30 to 87.78" at={at.i2} />
      <Scar big="2026: the final" small="His first one ever" at={at.i3} color={GOLD} />
    </Shot>,

    <StarScene key="jsn" star={STARS.jsn} lead="This year, he has" leadAt={at.l1} nameAt={at.l1 + 900} statAt={at.l2} />,

    <Crowning key="moment" m={d.B.m} side="right" kicker="His first championship game" stat="His moment" statAt={at.n1} title={["Can he", "finish it?"]} titleAt={at.n2} nameAt={at.nn} ms={scenes[8]} />,

    <Box key="both" sx={{ ...fill, bgcolor: "#000" }}>
      {[d.A, d.B].map((f, i) => (
        <Pic
          key={f.m}
          m={f.m}
          scene="walkout"
          filter="contrast(1.15) saturate(1.1)"
          sx={{ top: "6%", bottom: "20%", width: "49%", [i ? "right" : "left"]: 0, animation: a(i ? "ffnFromR" : "ffnFromL", 500, i ? at.y2 : at.y1), maskImage: `linear-gradient(${i ? "270deg" : "90deg"}, #000 72%, transparent)` }}
        />
      ))}
      {["Came from nothing", "Everything but this"].map((t, i) => (
        <Box key={t} sx={{ position: "absolute", bottom: "6%", width: "50%", [i ? "right" : "left"]: 0, textAlign: "center", px: 1 }}>
          <T size={5.4} max={50} color={GOLD} anim={a("ffnSlam", 450, (i ? at.y2 : at.y1) + 500)}>
            {t}
          </T>
        </Box>
      ))}
      <Bolt color={GOLD} />
    </Box>,

    <Box key="end" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.z2}>
        <Box role="img" aria-label={`${d.A.m} and ${d.B.m}, face to face`} sx={{ ...fill, bottom: { xs: "22%", sm: 0 }, background: `url("${SHOTS.faceOff}") 50% 22% / cover`, animation: a("ffnPushIn", scenes[10], 0, "linear") }} />
        <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 16%, rgba(0,0,0,.55) 36%, transparent 58%)" }} />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: { xs: "9%", sm: "6%" }, textAlign: "center", px: 2 }}>
          <T size={7.4} max={64} color={GOLD} anim={a("ffnFromB", 450, at.z1)} sx={{ textShadow: "0 0 24px #000" }}>
            Two stories. One trophy.
          </T>
          <T size={7.4} max={64} anim={a("ffnSlam", 500, at.z2)} sx={{ mt: 1, textShadow: "0 0 24px #000" }}>
            Only one gets his ending
          </T>
          <T size={3.8} max={28} color="#ddd" anim={a("ffnFadeIn", 400, at.z2 + 1200)} sx={{ mt: 1.5, letterSpacing: ".14em" }}>
            {d.week} · {stakesOf(d.final)[0].replace(/^Winner: /, "")}
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.z2} />
    </Box>,
  ];
  return els.map((el, i) => ({ dur: scenes[i], el }));
}

// --- The Toilet Bowl ----------------------------------------------------------------------------------------------

const HORROR = "grayscale(.6) sepia(.45) hue-rotate(50deg) contrast(1.35)";

/** A run of results stamped up one by one, over the man himself. */
function Skid({ m, top, results, at, gap, children }: { m: string; top: ReactNode; results: string; at: number; gap: number; children?: ReactNode }) {
  return (
    <Box sx={{ ...fill, bgcolor: "#000" }}>
      <Pic m={m} scene="mugshot" filter={`${HORROR} brightness(.5)`} sx={{ inset: 0, animation: "ffnGlitch 1.6s steps(2) infinite" }} />
      <Vignette />
      <Box sx={{ ...center, justifyContent: "flex-end", pb: "12vh" }}>
        {top}
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "1.6vmin", mt: "3vmin" }}>
          {[...results].map((r, i) => (
            <Box
              key={i}
              sx={{
                width: "11vmin",
                maxWidth: 150,
                aspectRatio: "1",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: DISPLAY,
                fontWeight: 700,
                fontSize: vm(8, 110),
                color: "#fff",
                bgcolor: r === "W" ? "#2e7d32" : "#b00000",
                animation: a("ffnSlam", 320, at + i * gap),
              }}
            >
              {r}
            </Box>
          ))}
        </Box>
        {children}
      </Box>
    </Box>
  );
}

export function toiletEpic(d: Data, { scenes, at }: Cues): Scene[] {
  const [chris, andrew] = [d.A.m, d.B.m];
  const els: ReactNode[] = [
    <Box key="open" sx={{ ...center, bgcolor: "#000" }}>
      <Box sx={{ position: "absolute", top: 0, left: "20%", right: "20%", height: 6, bgcolor: "#e8ffe8", boxShadow: "0 0 60px 20px rgba(200,255,200,.35)", animation: "ffnFlicker 1.3s linear infinite" }} />
      <Box sx={{ fontFamily: "'Courier New', monospace", fontSize: { xs: "3vw", sm: vm(5, 60) }, color: RED, letterSpacing: ".1em", textTransform: "uppercase", whiteSpace: "nowrap", animation: `ffnType 1800ms steps(40) ${at.s1}ms both` }}>
        Somewhere at the bottom of the standings…
      </Box>
      <T size={12} max={110} color="#c6d84a" anim={`${a("ffnSlam", 450, at.s2)}, ffnShake 300ms linear ${at.s2 + 400}ms 2`} sx={{ mt: "5vmin" }}>
        Something stinks
      </T>
    </Box>,

    <Skid
      key="chris"
      m={chris}
      results="WLLLLL"
      at={at.c2}
      gap={Math.min(330, (scenes[1] - at.c2 - 700) / 6)}
      top={
        <T size={17} max={150} color={RED} anim={a("ffnSlam", 500, at.c1)} sx={{ textShadow: "0 0 30px #000" }}>
          {chris}
        </T>
      }
    />,

    <Box key="xmas" sx={{ ...fill, background: "radial-gradient(70% 80% at 50% 40%, #143d1c, #000 80%)" }}>
      <Box sx={center}>
        <T size={5} max={40} color="#ff8a80" anim={a("ffnFadeIn", 400, at.x1)} sx={{ letterSpacing: ".1em" }}>
          🎄 Christmas Day 🎄
        </T>
        <T size={8} max={72} wide={1.2} anim={a("ffnFadeIn", 400, at.x1 + 500)} sx={{ mt: 1.5 }}>
          {chris} cut Jacory <span style={{ whiteSpace: "nowrap" }}>Croskey-Merritt</span>
        </T>
        <Box sx={{ mt: "5vmin", animation: a("ffnSlam", 450, at.x2) }}>
          <T size={12} max={130} color={GOLD}>
            128 yards + TD
          </T>
          <T size={4.4} max={32} color="#ddd" sx={{ mt: 1 }}>
            His very next game. For nobody.
          </T>
        </Box>
        <T size={7} max={60} color="#ff5252" anim={a("ffnSlam", 450, at.x3)} sx={{ mt: "5vmin" }}>
          Now he plays for {andrew}
        </T>
      </Box>
      <Flash delay={at.x2} />
    </Box>,

    <Box key="margin" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.p2}>
        <Pic m={chris} scene="mugshot" filter={`${HORROR} brightness(.3)`} sx={{ inset: 0 }} />
        <Vignette />
        <Box sx={center}>
          <T size={5} max={40} color="#ddd" anim={a("ffnFadeIn", 400, at.p1)}>
            Noah 92.14 · Chris 92.00
          </T>
          <Box sx={{ display: "flex", my: "3vmin" }}>
            {["0", ".", "1", "4"].map((c, i) => (
              <T key={i} size={34} max={300} color={RED} anim={a("ffnSlam", 380, at.p2 + i * 420)} sx={{ textShadow: "0 0 40px #500" }}>
                {c}
              </T>
            ))}
          </Box>
          <T size={6} max={52} anim={a("ffnSlam", 420, at.p3)}>
            On a missed field goal
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.p2} color="#f00" />
    </Box>,

    <Skid
      key="andrew"
      m={andrew}
      results="LLLLLWLLLL"
      at={at.n3}
      gap={Math.min(240, (scenes[4] - at.n3 - 600) / 10)}
      top={
        <>
          <T size={17} max={150} color={RED} anim={a("ffnSlam", 500, at.n1)} sx={{ textShadow: "0 0 30px #000" }}>
            {andrew}
          </T>
          <T size={6} max={50} color="#9be29f" anim={a("ffnFadeIn", 300, at.n2)} sx={{ mt: 1 }}>
            Started 4-1. Then…
          </T>
        </>
      }
    />,

    <Box key="bench" sx={{ ...fill, background: "radial-gradient(70% 80% at 50% 40%, #2c2410, #000 80%)" }}>
      <Jolt at={at.b3}>
        <Box sx={center}>
          <T size={20} max={190} color="#c6d84a" anim={a("ffnSlam", 450, at.b1)} sx={{ fontVariantNumeric: "tabular-nums" }}>
            <CountUp to={46} delay={at.b1 + 100} ms={900} digits={0} />
          </T>
          <T size={5.4} max={44} anim={a("ffnFadeIn", 300, at.b1 + 500)}>
            points rotting on {andrew}&apos;s bench
          </T>
          <T size={4.4} max={34} color="#aaa" anim={a("ffnFadeIn", 300, at.b2)} sx={{ mt: "5vmin" }}>
            Lost by 2.42 to Daniel, who had
          </T>
          <T size={13} max={120} color={RED} anim={a("ffnSlam", 450, at.b3)} sx={{ mt: 1.5 }}>
            No kicker
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.b3} color="#f00" />
    </Box>,

    <Box key="doom" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.d3}>
        {[chris, andrew].map((m, i) => (
          <Box key={m} sx={{ ...fill, animation: `ffnFadeOut 250ms linear ${at.d2}ms both` }}>
            <Pic m={m} scene="mugshot" filter={`${HORROR} brightness(.85)`} sx={{ top: 0, bottom: 0, width: "50%", [i ? "right" : "left"]: 0, animation: a(i ? "ffnFromR" : "ffnFromL", 450) }} />
          </Box>
        ))}
        <Vignette />
        <Box sx={center}>
          <T size={10} max={90} anim={`ffnFadeInOut ${at.d2 - at.d1}ms linear ${at.d1}ms both`} sx={{ position: "absolute", textShadow: "0 0 24px #000, 0 5px 0 #000" }}>
            Two men. One toilet.
          </T>
          <Box sx={{ position: "absolute", animation: `ffnFadeInOut ${at.d3 - at.d2}ms linear ${at.d2}ms both` }}>
            <T size={8} max={72}>The loser chugs a beer 🍺</T>
            <T size={8} max={72} sx={{ mt: 2 }}>
              and runs the 40
            </T>
          </Box>
          <T size={25} max={230} color={RED} anim={a("ffnSlam", 420, at.d3)} sx={{ position: "absolute", textShadow: "0 0 40px #500" }}>
            Drunk
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.d3} color="#f00" />
    </Box>,

    <Box key="title" sx={{ ...fill, background: "radial-gradient(60% 60% at 50% 50%, #200, #000)" }}>
      <Box sx={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: "6vmin", opacity: 0.55 }}>
        {[chris, andrew].map((m, i) => (
          <Face key={m} manager={m} sx={{ width: "38vmin", height: "38vmin", borderRadius: "50%", fontSize: "12vmin", animation: `ffnSwirl 2600ms cubic-bezier(.55,0,.8,.4) ${at.z2 + 900 + i * 150}ms both` }} />
        ))}
      </Box>
      <Jolt at={at.z2}>
        <Box sx={center}>
          <T size={6} max={50} color="#ddd" anim={a("ffnFadeIn", 300, at.z1)}>
            This is
          </T>
          <Box sx={{ position: "relative" }}>
            <T size={15} max={140} color={RED} anim={a("ffnSlam", 600, at.z2)} sx={{ textShadow: "0 0 30px #600, 0 6px 0 #000" }}>
              {d.look.title}
            </T>
            {[12, 30, 47, 66, 84].map((x, i) => (
              <Box key={x} aria-hidden sx={{ position: "absolute", top: "88%", left: `${x}%`, width: 8, height: 34 + (i % 3) * 20, bgcolor: RED, borderRadius: "0 0 8px 8px", transformOrigin: "50% 0", animation: `ffnDrip ${1400 + i * 200}ms ease-in ${at.z2 + 500 + i * 150}ms both` }} />
            ))}
          </Box>
          <T size={3.8} max={26} color="#aaa" anim={a("ffnFadeIn", 400, at.z2 + 1200)} sx={{ mt: 7, letterSpacing: ".3em" }}>
            {d.week}
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.z2} color="#f00" />
    </Box>,
  ];
  return els.map((el, i) => ({ dur: scenes[i], el }));
}
