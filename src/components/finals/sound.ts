"use client";

import { useEffect, useRef, useState } from "react";
import { soundContext } from "@/components/NotificationSound";
import type { Final } from "./finals";

// The intros' sound. Between the finalists of 2026, the legend tells each game's story: a made-up deep voice
// (Chatterbox, in a voice built from Kokoro's), each scene cut to his words: over synthesized music for the
// Championship, and on his own for the Toilet Bowl, until the flush. A Matchup of the Week has its own. Any other
// Championship is a fight night with the music alone, and any other Toilet Bowl is quiet.

/** When a recording says each line. */
export interface Cues {
  /** How long each scene lasts, in ms. */
  scenes: readonly number[];
  /** When each line starts, in ms from the start of its scene. */
  at: Readonly<Record<string, number>>;
}

/** A recorded intro: its sound, the scenes that go with it (./epic), and when each line is said. */
export interface Recording {
  src: string;
  script: "story" | "toilet" | "case";
  cues: Cues;
}

/** The finalists each recording is about, in the bracket's order. */
const NAMED = { champ: "Matthew-Ethan", toilet: "Chris-Andrew" };
const RECORDED: Record<keyof typeof NAMED, Recording> = {
  champ: {
    src: "/finals/championship-story.mp3",
    script: "story",
    cues: {
      scenes: [7110, 9084, 8027, 8379, 11924, 5937, 13994, 8306, 7679, 5369, 6750],
      at: { q1: 900, q2: 3000, r1: 600, r2: 2775, r3: 6222, f1: 600, f2: 2899, f3: 4781, v1: 1100, v2: 3172, v3: 5315, w1: 500, w2: 6799, wn: 9620, h1: 900, h2: 2861, i1: 500, i2: 4808, i3: 10033, l1: 500, l2: 3343, n1: 500, n2: 3599, nn: 5311, y1: 400, y2: 2389, z1: 600, z2: 2675 },
    },
  },
  toilet: {
    src: "/finals/toilet-bowl-legend.mp3",
    script: "toilet",
    cues: {
      scenes: [5035, 7401, 7067, 4857, 11856, 10978, 9924, 5263, 5202, 8216, 6352, 6536, 6443, 6642, 3145, 7796, 7037, 5138, 8190, 9225],
      at: { s1: 500, s2: 3336, h1: 500, h2: 2873, h3: 4539, c1: 350, c2: 1305, c3: 3949, k1: 450, k2: 2688, t1: 500, t2: 3385, t3: 5239, t4: 9549, a1: 500, a2: 3094, a3: 5599, a4: 7367, a5: 9108, p0: 500, p1: 3364, p2: 5069, p3: 7841, r1: 500, r2: 2753, w1: 900, n1: 400, n2: 2202, n3: 5343, m1: 450, m2: 3735, f1: 450, f2: 4101, v1: 450, v2: 3847, g1: 400, g2: 4068, l1: 400, b0: 500, b1: 2191, b2: 5403, u1: 600, u2: 3201, u3: 5060, e1: 500, e2: 3044, d1: 500, d2: 2966, d3: 5834, z1: 500, z2: 3179 },
    },
  },
};

/** The Matchups of the Week's own recordings, by league, week and the two managers (in alphabetical order). */
const MOTW_RECORDED: Record<string, Recording> = {
  "ss:19:Noah-Zachary": {
    src: "/finals/family-business.mp3",
    script: "case",
    cues: {
      scenes: [7339, 6138, 4613, 7273, 6330, 8573, 5338, 6473, 5370, 8635],
      at: { a1: 800, a2: 3188, a3: 5213, b1: 600, b2: 2625, c1: 600, c2: 2817, d1: 600, d2: 5008, e1: 600, e2: 3116, f1: 700, f2: 2533, f3: 5241, g1: 600, g2: 3372, h1: 700, h2: 2576, i1: 600, i2: 3073, j1: 600, j2: 4496 },
    },
  },
};

/** The recording about this final, if there's one. Second Season's finalists got there another way. */
export function recordingOf(final: Final): Recording | null {
  if (final.kind === "motw") return MOTW_RECORDED[`${final.league}:${final.week}:${final.teams.map((t) => t.manager).sort().join("-")}`] ?? null;
  const named = final.league !== "ss" && final.teams.map((t) => t.manager).join("-") === NAMED[final.kind];
  return named ? RECORDED[final.kind] : null;
}
/** What plays with any other final's intro. */
export const plainSound = (final: Final) => (final.kind === "champ" ? "/finals/championship-music.mp3" : null);

/** How long each of the plain intros' scenes lasts, in ms. The music is cut to the Championship's. */
export const SCENES = {
  champ: [4000, 7400, 7000, 3400, 2600, 3000],
  toilet: [3600, 1800, 1800, 5800, 3400],
} as const;
/** When the music hits for each name, in ms from the start of that manager's walkout. */
export const NAME_AT = [5600, 5200] as const;

const buffers = new Map<string, Promise<AudioBuffer | null>>();
function load(c: AudioContext, src: string) {
  let p = buffers.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => c.decodeAudioData(b))
      .catch(() => {
        buffers.delete(src);
        return null;
      });
    buffers.set(src, p);
  }
  return p;
}

/** Plays it from `from` seconds in. Returns what turns it down, and off. */
function start(c: AudioContext, buffer: AudioBuffer, from: number, volume: number) {
  const gain = c.createGain();
  gain.gain.value = volume;
  gain.connect(c.destination);
  const node = c.createBufferSource();
  node.buffer = buffer;
  node.connect(gain);
  node.start(0, from);
  return {
    gain,
    stop() {
      gain.gain.setTargetAtTime(0, c.currentTime, 0.08);
      node.stop(c.currentTime + 0.4);
    },
  };
}

const VOLUME = 0.85;
/** How long an intro waits for its sound before it starts without it. */
const WAIT_MS = 1500;

/**
 * The sound for an intro on screen. `ready` once the scenes can start. When the browser won't play sound until
 * a tap, it comes in at the right place on the first one.
 */
export function useIntroSound(src: string | null, muted: boolean): { ready: boolean } {
  const [ready, setReady] = useState(!src);
  const gain = useRef<GainNode | null>(null);
  const quiet = useRef(muted);
  useEffect(() => {
    quiet.current = muted;
    if (gain.current) gain.current.gain.value = muted ? 0 : VOLUME;
  }, [muted]);
  useEffect(() => {
    if (!src) return;
    const c = soundContext();
    let off = false;
    let began = 0;
    let playing: ReturnType<typeof start> | null = null;
    const begin = () => {
      if (off || began) return;
      began = performance.now();
      setReady(true);
    };
    const late = setTimeout(begin, WAIT_MS);
    const wake = () => void c?.resume().catch(() => {});
    window.addEventListener("pointerdown", wake);
    let buffer: AudioBuffer | null = null;
    const play = () => {
      if (off || playing || !c || !buffer || !began || c.state !== "running") return;
      const at = (performance.now() - began) / 1000;
      if (at >= buffer.duration) return;
      playing = start(c, buffer, at, quiet.current ? 0 : VOLUME);
      gain.current = playing.gain;
    };
    if (c) {
      c.addEventListener("statechange", play);
      wake();
      void load(c, src).then((b) => {
        buffer = b;
        begin();
        play();
      });
    }
    return () => {
      off = true;
      clearTimeout(late);
      window.removeEventListener("pointerdown", wake);
      c?.removeEventListener("statechange", play);
      playing?.stop();
      gain.current = null;
    };
  }, [src]);
  return { ready };
}
