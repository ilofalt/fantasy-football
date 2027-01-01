"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import Box from "@mui/material/Box";
import { a, Bolt, center, fill, Flash, Pic, Smoke, Spot, T as Plain, vm, type Data, type Scene } from "./intro-parts";
import { CASE_CLIPS, CASE_PICTURES } from "./caseFiles";
import { DISPLAY, stakesOf } from "./look";
import type { Cues } from "./sound";

// The 2026 finals' own intros, a minute or more each: the announcer tells how Matthew and Ethan got to the
// Championship, and how Chris and Andrew got to the Toilet Bowl. Every scene waits on his words, so its times
// come from the recording (RECORDED in ./sound). The facts are from the season's own data (src/content): Gibbs's and
// Smith-Njigba's points are through Week 16, each already the most in a season at his position since 2022.

/** Words, bigger on a wide screen, where the room is. */
export const T = ({ sx, wide = 1.4, ...p }: ComponentProps<typeof Plain> & { wide?: number }) => (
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
export function CountUp({ to, delay, ms = 1100, digits = 2 }: { to: number; delay: number; ms?: number; digits?: number }) {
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
export const Jolt = ({ at, children }: { at: number; children: ReactNode }) => (
  <Box sx={{ ...fill, animation: `ffnShake 380ms linear ${at}ms 2` }}>{children}</Box>
);

export const Vignette = () => (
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
        <Reel
          src={WALKOUTS[left ? 0 : 1]}
          alt={`${m}'s walkout`}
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

/** The finalists themselves: [Matthew's, Ethan's]. */
const STARES = ["/finals/matthew-stare.webp", "/finals/ethan-stare.webp"] as const;
const WALKOUTS = ["/finals/matthew-walkout-2.webp", "/finals/ethan-walkout-2.webp"] as const;

/** What the story shows, to fetch as it opens. */
export const STORY_PICTURES = [...Object.values(STARS).map((s) => s.img), ...Object.values(SHOTS), ...STARES, ...WALKOUTS];

export const SIDE = "@media (min-aspect-ratio: 1/1)";

/** The pictures that move: each one's clip starts on the picture itself. */
const clipsOf = (names: string[]) => names.map((n) => [`/finals/${n}.webp`, `/finals/${n}.mp4`] as const);
const STORY = clipsOf(["matthew-locker-room", "matthew-rain", "matthew-gym", "matthew-stare", "matthew-walkout-2", "ethan-stare", "ethan-confetti", "ethan-empty-case", "ethan-walkout-2", "face-off"]);
const TOILET = clipsOf(["toilet-hallway", "chris-deal", "chris-quarterback", "chris-missed-kick", "chris-throne", "andrew-returns", "andrew-car-wash", "andrew-bench", "toilet-forty", "toilet-face-off"]);
const CLIPS: Record<string, string> = Object.fromEntries([...STORY, ...TOILET, ...CASE_PICTURES.map((p, i) => [p, CASE_CLIPS[i]])]);
/** What each script plays, to fetch as it opens. */
export const STORY_CLIPS = STORY.map(([, clip]) => clip);
export const TOILET_CLIPS = TOILET.map(([, clip]) => clip);

/** A picture filling its box, or its clip, which starts `delay` ms in and stops on its last frame. */
export function Film({ src, alt, at = "center 25%", delay = 0, sx }: { src: string; alt: string; at?: string; delay?: number; sx?: object }) {
  const video = useRef<HTMLVideoElement>(null);
  const clip = CLIPS[src];
  useEffect(() => {
    const t = setTimeout(() => void video.current?.play().catch(() => {}), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <Box role="img" aria-label={alt} sx={{ ...fill, background: `url("${src}") ${at} / cover`, ...sx }}>
      {clip && <video ref={video} src={clip} poster={src} muted playsInline preload="auto" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: at }} />}
    </Box>
  );
}

/** A Film in a box of its own, like Pic. `inner` and `filter` are the film's. */
const Reel = ({ src, alt, delay, sx, inner, filter }: { src: string; alt: string; delay?: number; sx: object; inner?: string; filter?: string }) => (
  <Box sx={{ position: "absolute", overflow: "hidden", ...sx }}>
    <Film src={src} alt={alt} at="center 30%" delay={delay} sx={{ filter, animation: inner }} />
  </Box>
);

/** One of the shots, pushing in slowly: on its side of a wide screen with the words on the other, above them on a phone. */
export function Shot({ src, alt, side, ms, delay, filter, sx, children }: { src: string; alt: string; side: "left" | "right"; ms: number; delay?: number; filter?: string; sx?: object; children?: ReactNode }) {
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
        <Film src={src} alt={alt} delay={delay} sx={{ filter, animation: a("ffnPushIn", ms, 0, "linear") }} />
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
        <Reel
          key={f.m}
          src={STARES[i]}
          alt={f.m}
          // Late enough that his snarl is saved for "a monster".
          delay={at.q2 + 1900}
          filter="grayscale(1) brightness(.68) contrast(1.15)"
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
      <Shot src={SHOTS.gym} alt={`${d.A.m}, training at sunrise`} side="left" ms={scenes[3]} delay={at.v1} sx={{ animation: a("ffnFadeIn", 900, at.v1) }}>
        <T size={9} max={80} anim={`ffnFadeInOut ${at.v2 - at.v1}ms linear ${at.v1}ms both`}>
          And then… 2026
        </T>
      </Shot>
      <Box sx={{ ...fill, animation: a("ffnFadeIn", 200, at.v3) }}>
        <Jolt at={at.v3 + 900}>
          <Reel src={STARES[0]} alt={d.A.m} delay={at.v3} inner={a("ffnPushIn", scenes[3] - at.v3, at.v3, "linear")} filter="contrast(1.2)" sx={{ inset: 0 }} />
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
      <Reel src={STARES[1]} alt={d.B.m} inner={a("ffnPushIn", at.h2, 0, "linear")} filter="contrast(1.15)" sx={{ inset: 0, animation: a("ffnFadeIn", 700) }} />
      <Vignette />
      <Shot src={SHOTS.confetti} alt={`${d.B.m}, in someone else's confetti`} side="right" ms={scenes[5]} delay={at.h2 - 250} sx={{ animation: a("ffnFadeIn", 350, at.h2 - 250) }}>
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
        <Reel
          key={f.m}
          src={WALKOUTS[i]}
          alt={f.m}
          delay={i ? at.y2 : at.y1}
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
        <Film src={SHOTS.faceOff} alt={`${d.A.m} and ${d.B.m}, face to face`} at="50% 22%" sx={{ bottom: { xs: "22%", sm: 0 }, animation: a("ffnPushIn", scenes[10], 0, "linear") }} />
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

/** A run of results stamped up one by one, over the man himself: all from `at`, or the first then and the rest from `then`. */
function Skid({ m, top, results, at, then, gap, children }: { m: string; top: ReactNode; results: string; at: number; then?: number; gap: number; children?: ReactNode }) {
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
                animation: a("ffnSlam", 320, then && i ? then + (i - 1) * gap : at + i * gap),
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

/** The Toilet Bowl's own pictures, made for it. */
const GRIM = {
  hallway: "/finals/toilet-hallway.webp",
  deal: "/finals/chris-deal.webp",
  quarterback: "/finals/chris-quarterback.webp",
  missedKick: "/finals/chris-missed-kick.webp",
  throne: "/finals/chris-throne.webp",
  returns: "/finals/andrew-returns.webp",
  carWash: "/finals/andrew-car-wash.webp",
  bench: "/finals/andrew-bench.webp",
  forty: "/finals/toilet-forty.webp",
  faceOff: "/finals/toilet-face-off.webp",
} as const;

/** What the Toilet Bowl shows, to fetch as it opens. */
export const TOILET_PICTURES = Object.values(GRIM);

const SLIME = "#c6d84a";
/** How his glory days look: warm and gold. */
const GLORY = "sepia(.5) saturate(1.5) contrast(1.1) brightness(.95)";
export const SHADE = { textShadow: "0 0 24px #000, 0 5px 0 rgba(0,0,0,.7)" };

/** A picture of both of them over the whole screen, words along the bottom. */
const Wide = ({ src, alt, ms, delay, at = "50% 38%", children }: { src: string; alt: string; ms: number; delay?: number; at?: string; children: ReactNode }) => (
  <>
    <Film src={src} alt={alt} at={at} delay={delay} sx={{ bottom: { xs: "22%", sm: 0 }, animation: a("ffnPushIn", ms, 0, "linear") }} />
    <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 16%, rgba(0,0,0,.6) 36%, transparent 60%)" }} />
    <Box sx={{ position: "absolute", left: 0, right: 0, bottom: { xs: "9%", sm: "6%" }, textAlign: "center", px: 2 }}>{children}</Box>
  </>
);

/** His half of the screen: a side of a wide one, the top or bottom of a phone. */
const half = (i: number) => ({
  ...(i ? { top: "50%", bottom: 0 } : { top: 0, bottom: "50%" }),
  left: 0,
  right: 0,
  [SIDE]: { top: 0, bottom: 0, left: i ? "50%" : 0, right: i ? 0 : "50%" },
});

/** His glory days: his portrait in gold, framed beside the words on a wide screen and behind them on a phone. */
const Glory = ({ m, ms, children }: { m: string; ms: number; children: ReactNode }) => (
  <Box sx={{ ...fill, background: "radial-gradient(80% 90% at 50% 40%, #5a3d0c, #000 78%)" }}>
    <Spot x="28%" />
    <Pic
      m={m}
      scene="portrait"
      inner={a("ffnPushIn", ms, 0, "linear")}
      filter={GLORY}
      sx={{ inset: 0, maskImage: "linear-gradient(0deg, transparent 12%, #000 52%)", [SIDE]: { inset: "auto", top: "10%", left: "6%", height: "80%", aspectRatio: "1", maxWidth: "46%", maskImage: "none", border: `4px solid ${GOLD}`, boxShadow: `0 0 70px ${GOLD}66` } }}
    />
    <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "7%", px: 2, textAlign: "center", [SIDE]: { left: "53%", right: "2%", top: 0, bottom: 0, px: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } }}>{children}</Box>
  </Box>
);

/** The title he once won, over his portrait in gold. */
const Title = ({ m, year, at, ms, sx }: { m: string; year: string; at: number; ms: number; sx?: object }) => (
  <Box sx={{ position: "absolute", overflow: "hidden", ...sx }}>
    <Pic m={m} scene="portrait" inner={a("ffnPushIn", ms, 0, "linear")} filter={GLORY} sx={{ inset: 0 }} />
    <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 12%, transparent 60%)" }} />
    <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "12%", textAlign: "center", px: 1 }}>
      <T size={9} max={90} color={GOLD} anim={a("ffnSlam", 450, at)} sx={SHADE}>
        {year}
      </T>
      <T size={5} max={48} anim={a("ffnSlam", 450, at + 200)} sx={{ mt: 1, ...SHADE }}>
        Champion
      </T>
    </Box>
  </Box>
);

export function toiletEpic(d: Data, { scenes, at }: Cues): Scene[] {
  const [chris, andrew] = [d.A.m, d.B.m];
  const both = [chris, andrew];
  const els: ReactNode[] = [
    <Box key="open" sx={{ ...fill, bgcolor: "#000" }}>
      <Film src={GRIM.hallway} alt="A toilet at the end of a dark hallway" at="50% 60%" sx={{ animation: `${a("ffnPushIn", scenes[0], 0, "linear")}, ffnFlicker 1.3s linear infinite` }} />
      <Vignette />
      <Box sx={center}>
        <Box sx={{ fontFamily: "'Courier New', monospace", fontSize: { xs: "3vw", sm: vm(5, 60) }, color: "#ff5252", letterSpacing: ".1em", textTransform: "uppercase", whiteSpace: "nowrap", textShadow: "0 0 12px #000", animation: `ffnType 1800ms steps(40) ${at.s1}ms both` }}>
          Somewhere at the bottom of the standings…
        </Box>
        <T size={12} max={110} color={SLIME} anim={`${a("ffnSlam", 450, at.s2)}, ffnShake 300ms linear ${at.s2 + 400}ms 2`} sx={{ mt: "5vmin", ...SHADE }}>
          Something stinks
        </T>
      </Box>
    </Box>,

    <Box key="champions" sx={{ ...fill, bgcolor: "#000" }}>
      {both.map((m, i) => (
        <Box key={m} sx={{ ...fill, animation: a(i ? "ffnFromR" : "ffnFromL", 500, at.h1) }}>
          <Title m={m} year={["2022", "2023"][i]} at={at.h1 + 1900} ms={scenes[1]} sx={half(i)} />
        </Box>
      ))}
      {/* Then the gold's gone. */}
      <Box sx={{ ...fill, bgcolor: "#000", animation: a("ffnFadeIn", 200, at.h3 - 100) }}>
        <Jolt at={at.h3}>
          {both.map((m, i) => (
            <Pic key={m} m={m} scene="mugshot" filter={`${HORROR} brightness(.75)`} sx={half(i)} />
          ))}
          <Vignette />
          <Box sx={center}>
            <T size={9} max={84} anim={a("ffnFadeIn", 300, at.h3)} sx={SHADE}>
              One of them loses
            </T>
            <T size={15} max={140} color={RED} anim={a("ffnSlam", 500, at.h3 + 1500)} sx={{ mt: 1, ...SHADE }}>
              Everything
            </T>
          </Box>
        </Jolt>
      </Box>
      <Flash delay={at.h3} color="#f00" />
    </Box>,

    <Box key="chris" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.c1}>
        <Glory m={chris} ms={scenes[2]}>
          <T size={20} max={180} wide={1.25} anim={a("ffnSlam", 500, at.c1)} sx={SHADE}>
            {chris}
          </T>
          <T size={5.6} max={50} wide={1.15} color={GOLD} anim={a("ffnSlam", 420, at.c2)} sx={{ mt: 1.5, ...SHADE }}>
            The league&apos;s first champion
          </T>
          <T size={5.6} max={50} wide={1.15} color={GOLD} anim={a("ffnSlam", 420, at.c3)} sx={{ mt: 1, ...SHADE }}>
            Its greatest trader ever
          </T>
        </Glory>
      </Jolt>
      <Flash delay={at.c1} />
    </Box>,

    <Skid
      key="skid1"
      m={chris}
      results="WLLLLL"
      at={at.k1 + 900}
      then={at.k2 + 200}
      gap={Math.min(330, (scenes[3] - at.k2 - 700) / 5)}
      top={
        <T size={8} max={74} anim={a("ffnFadeIn", 300, at.k1)} sx={SHADE}>
          {chris} in 2026
        </T>
      }
    />,

    <Shot key="deal" src={GRIM.deal} alt={`${chris}, making a deal`} side="left" ms={scenes[4]}>
      <T size={9} max={84} wide={1.15} anim={a("ffnSlam", 450, at.t1 + 1500)}>
        He made a deal
      </T>
      <T size={11} max={104} color={GOLD} anim={a("ffnSlam", 450, at.t2)} sx={{ mt: "3vmin" }}>
        1 for 3
      </T>
      <T size={5.4} max={48} wide={1.2} anim={a("ffnSlam", 420, at.t3)} sx={{ mt: "3vmin" }}>
        Won it by <CountUp to={103.94} delay={at.t3} ms={1400} /> points
      </T>
      <T size={6} max={56} wide={1.2} color="#ff5252" anim={a("ffnFadeIn", 600, at.t4)} sx={{ mt: "4vmin" }}>
        It did not save him
      </T>
    </Shot>,

    <Shot key="allen" src={GRIM.quarterback} alt={`${chris}, under a giant quarterback`} side="right" ms={scenes[5]}>
      <T size={4.6} max={38} wide={1.2} color="#ccc" anim={a("ffnFadeIn", 300, at.a1)}>
        Week 15 · Win and he&apos;s safe
      </T>
      <T size={12} max={116} wide={1.15} anim={a("ffnSlam", 450, at.a2 + 1100)} sx={{ mt: "3vmin" }}>
        Josh Allen
      </T>
      <T size={5.6} max={50} wide={1.2} color="#ff8a65" anim={a("ffnSlam", 420, at.a3)} sx={{ mt: "2vmin" }}>
        The man he traded away
      </T>
      <T size={9.5} max={88} wide={1.1} color={GOLD} anim={a("ffnSlam", 420, at.a4)} sx={{ mt: "3vmin" }}>
        4 touchdowns
      </T>
      <T size={11} max={104} color="#ff5252" anim={a("ffnSlam", 450, at.a5 + 700)} sx={{ mt: "3vmin" }}>
        Buried
      </T>
      <Flash delay={at.a4} color="#ff6a00" />
    </Shot>,

    <Box key="margin" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.p2}>
        <Shot src={GRIM.missedKick} alt={`${chris}, on his knees in the rain as the kick misses`} side="left" ms={scenes[6]}>
          <T size={4.6} max={38} wide={1.2} color="#ccc" anim={a("ffnFadeIn", 400, at.p0)}>
            Week 16 · One last chance
          </T>
          <T size={5} max={44} wide={1.2} color="#fff" anim={a("ffnFadeIn", 400, at.p1)} sx={{ mt: "2.5vmin" }}>
            Noah 92.14 · {chris} 92.00
          </T>
          <Box sx={{ display: "flex", my: "3vmin" }}>
            {["0", ".", "1", "4"].map((c, i) => (
              <T key={i} size={24} max={230} color="#ff3b3b" anim={a("ffnSlam", 380, at.p2 + i * 420)} sx={{ textShadow: "0 0 40px #500" }}>
                {c}
              </T>
            ))}
          </Box>
          <T size={5.6} max={52} wide={1.2} anim={a("ffnSlam", 420, at.p3)}>
            On a missed field goal
          </T>
        </Shot>
      </Jolt>
      <Flash delay={at.p2} color="#f00" />
    </Box>,

    <Shot key="throne" src={GRIM.throne} alt={`${chris}, in a crown, waist-deep in green water`} side="right" ms={scenes[7]}>
      <T size={6.6} max={62} wide={1.3} color={GOLD} anim={a("ffnFadeIn", 500, at.r1)}>
        The greatest trader of all time
      </T>
      <T size={9.5} max={90} wide={1.2} color={SLIME} anim={a("ffnSlam", 500, at.r2)} sx={{ mt: "4vmin" }}>
        Couldn&apos;t trade his way out of this
      </T>
    </Shot>,

    <Box key="dark" sx={{ ...fill, bgcolor: "#000" }}>
      <Film src={GRIM.returns} alt={`${andrew}, walking out of the fog`} at="50% 32%" delay={at.w1 + 300} sx={{ animation: `ffnFadeIn 1800ms ease-in ${at.w1 + 300}ms both, ${a("ffnPushIn", scenes[8], 0, "linear")}` }} />
      <Vignette />
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "9%", textAlign: "center", px: 2 }}>
        <T size={7} max={64} anim={a("ffnFadeIn", 900, at.w1 + (scenes[8] - at.w1) * 0.45)} sx={SHADE}>
          A man who knows this place
        </T>
      </Box>
    </Box>,

    <Box key="andrew" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.n1}>
        <Pic m={andrew} scene="mugshot" inner={a("ffnPushIn", scenes[9], 0, "linear")} filter={`${HORROR} brightness(.9)`} sx={{ inset: 0 }} />
        <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 22%, transparent 72%)" }} />
        <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "7%", textAlign: "center", px: 2 }}>
          <T size={18} max={165} color={RED} anim={a("ffnSlam", 500, at.n1)} sx={SHADE}>
            {andrew}
          </T>
          <T size={5} max={44} anim={a("ffnFadeIn", 300, at.n2)} sx={{ mt: 1.5, ...SHADE }}>
            2022 · The very first Toilet Bowl
          </T>
          <T size={8.5} max={80} color="#ff5252" anim={a("ffnSlam", 450, at.n3 + 500)} sx={{ mt: 1, ...SHADE }}>
            Lost by <CountUp to={72.56} delay={at.n3 + 500} ms={900} />
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.n1} color="#f00" />
    </Box>,

    <Box key="title2023" sx={{ ...fill, bgcolor: "#000" }}>
      <Glory m={andrew} ms={scenes[10]}>
        <T size={18} max={165} color={GOLD} anim={a("ffnSlam", 450, at.m1 + 1300)} sx={SHADE}>
          2023
        </T>
        <T size={9} max={84} anim={a("ffnSlam", 450, at.m1 + 1500)} sx={{ mt: 1, ...SHADE }}>
          Champion
        </T>
      </Glory>
      <Box sx={{ ...fill, bgcolor: "#000", animation: a("ffnFadeIn", 500, at.m2 - 300) }}>
        <Box role="img" aria-label="The toilet, waiting" sx={{ ...fill, background: `url("${GRIM.hallway}") 50% 62% / 190%`, animation: a("ffnPushIn", scenes[10] - at.m2, at.m2, "linear"), "@media (max-aspect-ratio: 1/1)": { backgroundSize: "auto 150%" } }} />
        <Vignette />
        <Box sx={{ ...center, justifyContent: "flex-end", pb: "12vh" }}>
          <T size={6.4} max={58} color={SLIME} anim={a("ffnFadeIn", 400, at.m2)} sx={SHADE}>
            But the toilet
          </T>
          <T size={10.5} max={98} color={SLIME} anim={a("ffnFadeIn", 700, at.m2 + 1300)} sx={{ mt: 1, ...SHADE }}>
            Never forgets
          </T>
        </Box>
      </Box>
      <Flash delay={at.m1 + 1300} />
    </Box>,

    <Box key="free" sx={{ ...fill, bgcolor: "#000" }}>
      <Glory m={andrew} ms={scenes[11]}>
        <T size={22} max={200} color="#9be29f" anim={a("ffnSlam", 450, at.f1 + 900)} sx={SHADE}>
          4-1
        </T>
      </Glory>
      <Box sx={{ ...center, bgcolor: "rgba(0,0,0,.84)", animation: a("ffnFadeIn", 500, at.f2 - 200) }}>
        <T size={9} max={84} anim={a("ffnFadeIn", 600, at.f2 + 700)}>
          Then he stopped looking
        </T>
      </Box>
    </Box>,

    <Box key="hall" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.v2}>
        <Shot src="/finals/andrew-poster.webp" alt={`${andrew}'s mugshot`} side="right" ms={scenes[12]} filter={`${HORROR} brightness(.8)`}>
          <T size={4.6} max={40} wide={1.2} color="#ddd" anim={a("ffnFadeIn", 300, at.v1)}>
            Week 7 · Starting running back
          </T>
          <T size={11.5} max={108} wide={1.25} anim={a("ffnSlam", 450, at.v1 + 900)} sx={{ mt: "2vmin" }}>
            Breece Hall
          </T>
          <T size={7.4} max={68} wide={1.2} color={GOLD} anim={a("ffnSlam", 450, at.v1 + 2000)} sx={{ mt: "2vmin" }}>
            Wasn&apos;t even playing
          </T>
          <T size={10} max={94} wide={1.25} color="#ff5252" anim={a("ffnSlam", 450, at.v2 + 400)} sx={{ mt: "4vmin" }}>
            Lost by 7.30
          </T>
        </Shot>
      </Jolt>
      <Flash delay={at.v2 + 400} color="#f00" />
    </Box>,

    <Box key="car" sx={{ ...fill, bgcolor: "#300" }}>
      <Box sx={{ ...fill, background: "radial-gradient(70% 70% at 50% 50%, #c00, #200)", animation: "ffnFlicker .7s linear infinite" }} />
      <Box sx={center}>
        <T size={11} max={104} anim={a("ffnSlam", 380, at.g1)} sx={SHADE}>
          🚨 Alarms screaming
        </T>
        <T size={11} max={104} anim={a("ffnSlam", 380, at.g1 + (at.g2 - at.g1) * 0.45)} sx={{ mt: "4vmin", ...SHADE }}>
          Ship sinking 🚢
        </T>
      </Box>
      <Shot src={GRIM.carWash} alt={`${andrew}, washing his car while the stadium burns`} side="left" ms={scenes[13]} delay={at.g2} sx={{ animation: a("ffnFadeIn", 120, at.g2) }}>
        <T size={8} max={74} anim={a("ffnFadeIn", 300, at.g2)}>
          And {andrew}
        </T>
        <T size={11} max={104} wide={1.25} color="#6ec6ff" anim={a("ffnSlam", 450, at.g2 + 1000)} sx={{ mt: "3vmin" }}>
          Was washing his car 🧽
        </T>
      </Shot>
    </Box>,

    <Skid
      key="skid2"
      m={andrew}
      results="LLLLLWLLLL"
      at={at.l1}
      gap={Math.min(260, (scenes[14] - at.l1 - 500) / 10)}
      top={
        <T size={9} max={84} color="#ff5252" anim={a("ffnSlam", 450, at.l1)} sx={SHADE}>
          Lost 9 of his last 10
        </T>
      }
    />,

    <Shot key="bench" src={GRIM.bench} alt={`${andrew}, in front of a bench of skeletons`} side="right" ms={scenes[15]}>
      <T size={4.6} max={38} wide={1.2} color="#ccc" anim={a("ffnFadeIn", 300, at.b0)}>
        Week 16 · One last chance
      </T>
      <T size={20} max={190} color={SLIME} anim={a("ffnSlam", 450, at.b1)} sx={{ mt: "2vmin", fontVariantNumeric: "tabular-nums" }}>
        <CountUp to={46} delay={at.b1 + 100} ms={900} digits={0} />
      </T>
      <T size={5.4} max={48} wide={1.2} anim={a("ffnFadeIn", 300, at.b1 + 500)}>
        points rotting on his bench
      </T>
      <T size={10} max={94} color="#ff5252" anim={a("ffnSlam", 450, at.b2 + 600)} sx={{ mt: "4vmin" }}>
        Lost by 2.42
      </T>
      <Flash delay={at.b2 + 600} color="#f00" />
    </Shot>,

    <Box key="home" sx={{ ...fill, bgcolor: "#000" }}>
      <Pic m={andrew} scene="poster" inner={a("ffnPushIn", scenes[16], 0, "linear")} filter={`${HORROR} brightness(.95)`} sx={{ inset: 0, animation: a("ffnFadeIn", 600) }} />
      <Box sx={{ ...fill, background: "linear-gradient(0deg, #000 18%, transparent 66%)" }} />
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: "7%", textAlign: "center", px: 2 }}>
        <T size={5.4} max={50} color="#ddd" anim={a("ffnFadeIn", 400, at.u1)} sx={SHADE}>
          5 seasons · 4 Toilet Bowls
        </T>
        <T size={11} max={104} color={SLIME} anim={a("ffnSlam", 500, at.u2)} sx={{ mt: 1.5, ...SHADE }}>
          Welcome home
        </T>
        <T size={4.2} max={34} color="#aaa" anim={a("ffnFadeIn", 500, at.u3)} sx={{ mt: 1.5, ...SHADE }}>
          If you&apos;re even listening
        </T>
      </Box>
    </Box>,

    <Box key="settles" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.e2}>
        {both.map((m, i) => (
          <Box key={m} sx={{ ...fill, animation: a(i ? "ffnFromR" : "ffnFromL", 450, at.e1) }}>
            <Pic m={m} scene="poster" filter={`${HORROR} brightness(.85)`} sx={half(i)} />
            <Box sx={{ position: "absolute", top: i ? "95.5%" : "45.5%", left: 0, right: 0, textAlign: "center", px: 1, [SIDE]: { top: "5%", left: i ? "50%" : 0, right: i ? 0 : "50%" } }}>
              <T size={4.2} max={34} color="#ddd" anim={a("ffnFadeIn", 300, at.e1 + 700 + i * 500)} sx={{ display: "none", [SIDE]: { display: "block" }, ...SHADE }}>
                {["Week 14", "Week 3"][i]}
              </T>
              <T size={5} max={46} color={GOLD} anim={a("ffnSlam", 420, at.e1 + 700 + i * 500)} sx={{ mt: 0.5, ...SHADE }}>
                {["Won 89.78-59.76", "Won 102.84-91.52"][i]}
              </T>
            </Box>
          </Box>
        ))}
        <Vignette />
        <Box sx={{ ...center, bgcolor: "rgba(0,0,0,.6)", animation: a("ffnFadeIn", 150, at.e2 + 300) }}>
          <T size={13} max={120} color="#ff3b3b" anim={a("ffnSlam", 450, at.e2 + 400)} sx={SHADE}>
            This settles it
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.e2 + 400} color="#f00" />
    </Box>,

    <Box key="doom" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.d3}>
        <Box sx={{ ...fill, animation: `ffnFadeOut 300ms linear ${at.d2}ms both` }}>
          {both.map((m, i) => (
            <Pic key={m} m={m} scene="mugshot" filter={`${HORROR} brightness(.85)`} sx={half(i)} />
          ))}
          <Vignette />
          <Box sx={center}>
            <T size={9.5} max={88} sx={SHADE} anim={a("ffnSlam", 400, at.d1)}>
              Two champions
            </T>
            <T size={9.5} max={88} color={SLIME} sx={{ mt: 1, ...SHADE }} anim={a("ffnSlam", 400, at.d1 + 900)}>
              One toilet
            </T>
          </Box>
        </Box>
        <Box sx={{ ...fill, animation: a("ffnFadeIn", 300, at.d2) }}>
          <Wide src={GRIM.forty} alt={`${andrew} and ${chris}, lined up to run the 40`} ms={scenes[18]} delay={at.d2} at="50% 14%">
            <Box sx={{ animation: `ffnFadeOut 150ms linear ${at.d3}ms both` }}>
              <T size={7} max={64} sx={SHADE} anim={a("ffnFromB", 400, at.d2)}>
                The loser chugs a beer 🍺
              </T>
              <T size={7} max={64} sx={{ mt: 1, ...SHADE }} anim={a("ffnFromB", 400, at.d2 + 1300)}>
                and runs the 40
              </T>
            </Box>
          </Wide>
        </Box>
        <Box sx={{ ...center, justifyContent: "flex-end", pb: "8vh" }}>
          <T size={24} max={220} color={RED} anim={a("ffnSlam", 420, at.d3)} sx={{ textShadow: "0 0 40px #000, 0 6px 0 #000" }}>
            Drunk
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.d3} color="#f00" />
    </Box>,

    <Box key="title" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.z2}>
        <Wide src={GRIM.faceOff} alt={`${andrew} and ${chris}, nose to nose over a golden toilet`} ms={scenes[19]}>
          <T size={5.4} max={48} color="#ddd" anim={a("ffnFadeIn", 300, at.z1)} sx={SHADE}>
            This is
          </T>
          <Box sx={{ position: "relative", display: "inline-block" }}>
            <T size={12.5} max={116} wide={1.6} color={RED} anim={a("ffnSlam", 600, at.z2)} sx={{ whiteSpace: "nowrap", textShadow: "0 0 30px #000, 0 6px 0 #000" }}>
              {d.look.title}
            </T>
            {[12, 30, 47, 66, 84].map((x, i) => (
              <Box key={x} aria-hidden sx={{ position: "absolute", top: "88%", left: `${x}%`, width: 8, height: 24 + (i % 3) * 14, bgcolor: RED, borderRadius: "0 0 8px 8px", transformOrigin: "50% 0", animation: `ffnDrip ${1400 + i * 200}ms ease-in ${at.z2 + 500 + i * 150}ms both` }} />
            ))}
          </Box>
          <T size={3.8} max={26} color="#ccc" anim={a("ffnFadeIn", 400, at.z2 + 1200)} sx={{ mt: 4, letterSpacing: ".3em" }}>
            {d.week}
          </T>
        </Wide>
      </Jolt>
      <Flash delay={at.z2} color="#f00" />
    </Box>,
  ];
  return els.map((el, i) => ({ dur: scenes[i], el }));
}
