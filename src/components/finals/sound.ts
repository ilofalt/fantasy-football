"use client";

import { useEffect, useRef, useState } from "react";
import { soundContext } from "@/components/NotificationSound";
import type { Final } from "./finals";

// The intros' sound: a ring announcer over war drums and a crowd for the Championship, a grave narrator over a
// heartbeat for the Toilet Bowl (voices by Kokoro, the rest synthesized). The recordings follow the scenes' clock.

/** How long each intro's scenes last, in ms. The recordings are cut to these. */
export const SCENES = {
  champ: [4000, 7400, 7000, 3400, 2600, 3000],
  toilet: [3600, 1800, 1800, 5800, 3400],
} as const;
/** When the announcer says each name, in ms from the start of that manager's walkout. */
export const NAME_AT = [5600, 5200] as const;

/** The finalists the announcer and the narrator name, in the bracket's order. */
const NAMED = { champ: "Matthew-Ethan", toilet: "Chris-Andrew" };

/** What plays with a final's intro. Between anyone else, the Championship has the music alone, the Toilet Bowl nothing. */
export function introSound(final: Final): string | null {
  const named = final.league !== "ss" && final.teams.map((t) => t.manager).join("-") === NAMED[final.kind];
  if (final.kind === "champ") return named ? "/finals/championship.mp3" : "/finals/championship-music.mp3";
  return named ? "/finals/toilet-bowl.mp3" : null;
}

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
