"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { CountUp, Film, Jolt, SHADE, Shot, SIDE, T, Vignette } from "./epic";
import { a, center, fill, Flash, type Data, type Scene } from "./intro-parts";
import { CASE, CASE_CLIPS, CASE_PICTURES } from "./caseFiles";
import type { Cues } from "./sound";

// Second Season's first Matchup of the Week, Zachary vs. Noah: two brothers, told as a mob movie with a badge.
// The facts are from the season's own data (src/content): Noah's 52.30 in Week 10 is 2026's lowest score, Zachary
// paid $2 for Fernando Mendoza after Noah cut him, and the Maye trade is from 2025.

export { CASE_CLIPS, CASE_PICTURES };

const GOLD = "#ffc83d";
const RED = "#ff4b4b";
const BLUE = "#7db4ff";

/** The red and blue of a patrol car, over whatever's under it. */
const Lights = ({ at = 0 }: { at?: number }) => (
  <Box aria-hidden sx={{ ...fill, pointerEvents: "none", mixBlendMode: "screen", animation: a("ffnFadeIn", 300, at) }}>
    {["rgba(255,30,50,.5)", "rgba(40,100,255,.55)"].map((c, i) => (
      <Box key={c} sx={{ ...fill, background: `radial-gradient(55% 90% at ${i * 100}% 10%, ${c}, transparent 70%)`, animation: "ffnSiren 1.2s ease-in-out infinite", animationDelay: `${-i * 0.6}s` }} />
    ))}
  </Box>
);

/**
 * A picture of both of them, whole, so neither is cropped off a phone: words under it there. On a wide screen it
 * fills the screen with words along the bottom, or with `beside` it's on the left with words on its right.
 */
const Both = ({ src, alt, ms, at = "50% 25%", beside, children }: { src: string; alt: string; ms: number; at?: string; beside?: boolean; children: ReactNode }) => (
  <>
    <Box sx={{ position: "absolute", top: "9%", left: 0, right: 0, aspectRatio: "1", maxHeight: "62%", overflow: "hidden", [SIDE]: { top: 0, bottom: 0, right: beside ? "42%" : 0, aspectRatio: "auto", maxHeight: "none" } }}>
      <Film src={src} alt={alt} at={at} sx={{ [SIDE]: { animation: a("ffnPushIn", ms * (beside ? 2.5 : 1), 0, "linear") } }} />
      <Box sx={{ ...fill, background: "linear-gradient(0deg, #000, transparent 18%)", [SIDE]: { background: beside ? "linear-gradient(270deg, #000, transparent 14%)" : "linear-gradient(0deg, #000 12%, rgba(0,0,0,.6) 36%, transparent 60%)" } }} />
    </Box>
    <Box sx={{ position: "absolute", left: 0, right: 0, top: "58%", bottom: "4%", px: 2, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", [SIDE]: beside ? { top: 0, bottom: 0, left: "58%", right: "1%" } : { bottom: "6%", justifyContent: "flex-end" } }}>{children}</Box>
  </>
);

/** A rubber stamp. */
const Stamp = ({ children, at, size = 13 }: { children: ReactNode; at: number; size?: number }) => (
  <Box sx={{ display: "inline-block", transform: "rotate(-7deg)" }}>
    <T size={size} max={size * 9} color={RED} anim={a("ffnSlam", 420, at)} sx={{ border: "0.09em solid", borderRadius: "0.12em", px: "0.28em", py: "0.14em", bgcolor: "rgba(0,0,0,.45)", whiteSpace: "nowrap" }}>
      {children}
    </T>
  </Box>
);

export function caseClosed(d: Data, { scenes, at }: Cues): Scene[] {
  // He's told as Zachary and Noah, whichever of them has the higher seed.
  const [zachary, noah] = d.A.m === "Zachary" ? [d.A, d.B] : [d.B, d.A];
  const els: ReactNode[] = [
    <Box key="rules" sx={{ ...fill, bgcolor: "#000" }}>
      <Both src={CASE.open} alt="The brothers, back to back" ms={scenes[0]}>
        <T size={5} max={44} color={GOLD} anim={a("ffnFadeIn", 500, at.a1)} sx={SHADE}>
          The family has two rules
        </T>
        <T size={6.2} max={60} wide={1.5} anim={a("ffnFromB", 400, at.a2)} sx={{ mt: 1.5, ...SHADE }}>
          1. Never talk to the cops
        </T>
        <T size={6.2} max={60} wide={1.5} anim={a("ffnFromB", 400, at.a3)} sx={{ mt: 1, ...SHADE }}>
          2. Never lose to your brother
        </T>
      </Both>
      <Lights />
    </Box>,

    <Shot key="noah" src={CASE.noah} alt={`${noah.m}, in the interrogation room`} side="left" ms={scenes[1]}>
      <T size={17} max={160} wide={1.25} anim={a("ffnSlam", 480, at.b1)} sx={SHADE}>
        {noah.m}
      </T>
      <T size={5.4} max={48} wide={1.2} color={GOLD} anim={a("ffnFadeIn", 400, at.b1 + 700)} sx={{ mt: 1.5 }}>
        Ran the dynasty
      </T>
      <T size={15} max={140} color={RED} anim={a("ffnSlam", 450, at.b2)} sx={{ mt: "3vmin" }}>
        4-10
      </T>
      <T size={5} max={44} wide={1.2} color="#ddd" anim={a("ffnFadeIn", 400, at.b2 + 1500)} sx={{ mt: 1 }}>
        Business was bad
      </T>
    </Shot>,

    <Box key="zachary" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.c2}>
        <Shot src={CASE.zachary} alt={`Officer ${zachary.m}, walking through the rain`} side="right" ms={scenes[2]}>
          <T size={5} max={44} wide={1.2} color="#ddd" anim={a("ffnFadeIn", 400, at.c1)}>
            Then his brother did the unthinkable
          </T>
          <T size={7.6} max={70} wide={1.2} color={BLUE} anim={a("ffnSlam", 380, at.c2)} sx={{ mt: "4vmin" }}>
            He became
          </T>
          <T size={15} max={140} anim={a("ffnSlam", 420, at.c2 + 350)} sx={{ mt: 1, ...SHADE }}>
            The cops
          </T>
        </Shot>
        <Lights at={at.c2} />
      </Jolt>
      <Flash delay={at.c2} color={BLUE} />
    </Box>,

    <Box key="points" sx={{ ...fill, bgcolor: "#000" }}>
      <Both src={CASE.evidence} alt={`${zachary.m} and ${noah.m} at the evidence board`} ms={scenes[3]} beside>
        <T size={5} max={44} color="#ddd" anim={a("ffnFadeIn", 300, at.d1)} sx={SHADE}>
          {noah.m} · Week 10
        </T>
        <T size={19} max={180} color={RED} anim={a("ffnSlam", 450, at.d1 + 1000)} sx={{ mt: 1, fontVariantNumeric: "tabular-nums", ...SHADE }}>
          <CountUp to={52.3} delay={at.d1 + 1000} ms={900} />
        </T>
        <T size={5.2} max={46} anim={a("ffnSlam", 420, at.d1 + 2600)} sx={{ mt: 1, ...SHADE }}>
          The lowest score of the season
        </T>
        <T size={4.6} max={38} color={GOLD} anim={a("ffnFadeIn", 500, at.d2)} sx={{ mt: 1, ...SHADE }}>
          The family does not speak of it
        </T>
      </Both>
    </Box>,

    <Box key="tug" sx={{ ...fill, bgcolor: "#000" }}>
      <Both src={CASE.tug} alt={`${zachary.m} and ${noah.m} fighting over a helmet`} ms={scenes[4]} beside>
        <T size={5} max={44} color="#ddd" anim={a("ffnFadeIn", 300, at.e1)} sx={SHADE}>
          Cut by his own boss
        </T>
        <T size={9} max={84} anim={a("ffnSlam", 450, at.e1 + 900)} sx={{ mt: 1, ...SHADE }}>
          Fernando Mendoza
        </T>
        <T size={5.6} max={52} color={GOLD} anim={a("ffnSlam", 420, at.e2 + 300)} sx={{ mt: 1.5, ...SHADE }}>
          New home: {zachary.m}&apos;s, for $2
        </T>
      </Both>
    </Box>,

    <Box key="getaway" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.f3}>
        <Shot src={CASE.getaway} alt={`${zachary.m}, behind the wheel`} side="left" ms={scenes[5]}>
          <T size={5} max={44} wide={1.2} color="#ddd" anim={a("ffnFadeIn", 400, at.f1)}>
            His hands aren&apos;t clean either
          </T>
          <T size={9} max={84} wide={1.2} anim={a("ffnSlam", 420, at.f2)} sx={{ mt: "3vmin" }}>
            Drake Maye
          </T>
          <T size={4.4} max={36} wide={1.2} color="#bbb" anim={a("ffnFadeIn", 300, at.f2 + 900)} sx={{ my: 1 }}>
            walked, for
          </T>
          <T size={9} max={84} wide={1.2} anim={a("ffnSlam", 420, at.f2 + 1100)}>
            Lamar Jackson
          </T>
          <Box sx={{ mt: "5vmin" }}>
            <Stamp at={at.f3} size={6.6}>
              Worst deal ever
            </Stamp>
          </Box>
        </Shot>
      </Jolt>
      <Flash delay={at.f3} color="#f00" />
    </Box>,

    <Box key="arrest" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.g2}>
        <Shot src={CASE.arrest} alt={`Officer ${zachary.m}, bringing ${noah.m} in`} side="right" ms={scenes[6]}>
          <T size={5} max={44} wide={1.2} color="#ddd" anim={a("ffnFadeIn", 300, at.g1)}>
            He came for his own brother
          </T>
          {[
            ["Week 3", "95.04-84.66"],
            ["Week 14", "122.72-84.14"],
          ].map(([week, score], i) => (
            <Box key={week} sx={{ mt: "3vmin", animation: a("ffnSlam", 420, at.g1 + 1100 + i * 700) }}>
              <T size={4} max={32} wide={1.1} color={BLUE}>
                {week}
              </T>
              <T size={8} max={74} wide={1.2}>
                {score}
              </T>
            </Box>
          ))}
          <T size={11} max={104} color={GOLD} anim={a("ffnSlam", 450, at.g2)} sx={{ mt: "3.5vmin" }}>
            Got him twice
          </T>
        </Shot>
        <Lights at={at.g2} />
      </Jolt>
      <Flash delay={at.g2} color={BLUE} />
    </Box>,

    <Box key="court" sx={{ ...fill, bgcolor: "#000" }}>
      <Both src={CASE.court} alt={`${zachary.m} and ${noah.m}, side by side in court`} ms={scenes[7]} at="50% 28%">
        <T size={6} max={54} anim={a("ffnFadeIn", 400, at.h1)} sx={SHADE}>
          Now the family settles it
        </T>
        <T size={10} max={94} color={RED} anim={a("ffnSlam", 450, at.h2 + 1700)} sx={{ mt: 1.5, ...SHADE }}>
          Every last player
        </T>
        <T size={5} max={44} color={GOLD} anim={a("ffnFadeIn", 400, at.h2 + 2100)} sx={{ mt: 1, ...SHADE }}>
          is on the line
        </T>
      </Both>
    </Box>,

    <Box key="dinner" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.i2 + 300}>
        <Both src={CASE.dinner} alt={`${zachary.m} and ${noah.m}, glaring over Christmas dinner`} ms={scenes[8]} beside>
          <T size={6} max={54} color="#ddd" anim={a("ffnFadeIn", 400, at.i1)} sx={SHADE}>
            It isn&apos;t personal
          </T>
          <T size={10.5} max={98} color={GOLD} anim={a("ffnSlam", 450, at.i2 + 300)} sx={{ mt: 1.5, ...SHADE }}>
            It&apos;s extremely personal
          </T>
        </Both>
      </Jolt>
    </Box>,

    <Box key="closed" sx={{ ...fill, bgcolor: "#000" }}>
      <Jolt at={at.j2}>
        <Both src={CASE.faceOff} alt={`${zachary.m} and ${noah.m}, nose to nose over the table`} ms={scenes[9]} at="50% 25%">
          <Box sx={{ animation: `ffnFadeOut 150ms linear ${at.j2 - 100}ms both` }}>
            <T size={10} max={94} anim={a("ffnSlam", 450, at.j1)} sx={SHADE}>
              {zachary.m} vs. {noah.m}
            </T>
            <T size={6} max={54} color={RED} anim={a("ffnFadeIn", 400, at.j1 + 1900)} sx={{ mt: 1.5, ...SHADE }}>
              Blood in. Blood out.
            </T>
          </Box>
        </Both>
        <Box sx={{ ...center, bgcolor: "rgba(0,0,0,.45)", animation: a("ffnFadeIn", 120, at.j2) }}>
          <Vignette />
          <Lights />
          <Box sx={{ position: "relative" }}>
            <Stamp at={at.j2 + 250} size={15}>
              Case closed
            </Stamp>
          </Box>
          <T size={4.6} max={38} anim={a("ffnFadeIn", 400, at.j2 + 1300)} sx={{ position: "relative", mt: "7vmin", letterSpacing: ".14em", ...SHADE }}>
            {d.look.title}
          </T>
          <T size={3.8} max={28} color="#ddd" anim={a("ffnFadeIn", 400, at.j2 + 1500)} sx={{ position: "relative", mt: 1.5, letterSpacing: ".14em", ...SHADE }}>
            {d.week}
          </T>
        </Box>
      </Jolt>
      <Flash delay={at.j2 + 250} color="#f00" />
    </Box>,
  ];
  return els.map((el, i) => ({ dur: scenes[i], el }));
}
