"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Button from "@mui/material/Button";
import Portal from "@mui/material/Portal";
import VolumeUpIcon from "@mui/icons-material/VolumeUp";
import { blunderId, parseHash, splitTouchdown, touchdownId } from "@/lib/permalink";
import { isFx, isTakeover, type Sound } from "@/lib/notify/sound";
import { playFx } from "./MomentFx";
import { playTakeover } from "./beta/MatchupTakeover";

// The sound a notification makes when it comes in while the site is open on screen. The service worker
// (public/sw.js) asks the page to play it and shows the notification silently once it has. With the site
// closed it's the phone's own sound: a website can't give a notification one of its own. Most are recorded
// soundbites (public/sounds); the tunes made here play when one can't be loaded in time. An iPhone only lets a page make a sound after a tap, and keeps
// it quiet while the ring switch is on silent.

const OFF_KEY = "ff-sounds-off";
const CHANGED = "ff-sounds-changed";

const read = () => {
  try {
    return localStorage.getItem(OFF_KEY) !== "1";
  } catch {
    return true;
  }
};
const listen = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener("storage", changed);
  };
};

/** Whether this browser plays the sounds (on unless turned off in the account menu), and a way to switch them. */
export function useSounds() {
  const on = useSyncExternalStore(listen, read, () => true);
  const set = (next: boolean) => {
    try {
      if (next) localStorage.removeItem(OFF_KEY);
      else localStorage.setItem(OFF_KEY, "1");
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(CHANGED));
    // Turned on with a tap, so it can be heard straight away.
    if (next) void play("ding");
  };
  return { on, set };
}

// --- Making the sounds ---------------------------------------------------------

interface Tone {
  /** Seconds after the start. */
  at: number;
  freq: number;
  len: number;
  wave?: OscillatorType;
  vol?: number;
  /** Where the pitch slides to by the end. */
  to?: number;
  /** "bell" fades straight away; "held" holds until the end, like a horn. */
  shape?: "bell" | "held";
  /** A horn's brightness: a low-pass filter that opens as the note starts. */
  bright?: number;
  /** How far the pitch wobbles at the end of a long note, in Hz. */
  vibrato?: number;
}

const [B3, CS4, C4, D4, G4] = [246.94, 277.18, 261.63, 293.66, 392];
const [C5, E5, G5, C6, E6, G6] = [523.25, 659.26, 783.99, 1046.5, 1318.51, 1567.98];

const horn = (t: Tone): Tone[] =>
  // Two a little out of tune with each other sound fuller than one.
  [-7, 7].map((cents) => ({
    wave: "sawtooth",
    shape: "held",
    vol: 0.12,
    bright: 2600,
    ...t,
    freq: t.freq * 2 ** (cents / 1200),
    to: t.to && t.to * 2 ** (cents / 1200),
  }));

/** A sound without its own tune here plays the ding's when its clip can't be loaded in time. */
const TUNES: Partial<Record<Sound, Tone[]>> & Pick<Record<Sound, Tone[]>, "ding"> = {
  // Two bell notes.
  ding: [
    { at: 0, freq: 880, len: 0.7, vol: 0.25 },
    { at: 0, freq: 1760, len: 0.3, vol: 0.05 },
    { at: 0.13, freq: E6, len: 0.9, vol: 0.25 },
    { at: 0.13, freq: E6 * 2, len: 0.35, vol: 0.05 },
  ],
  // A quick double bloop.
  chat: [
    { at: 0, freq: 620, to: 990, len: 0.12, vol: 0.22 },
    { at: 0.1, freq: 830, to: 1320, len: 0.18, vol: 0.2 },
  ],
  // The stadium bugle: da-da-da DAAH da DAAAH.
  touchdown: [
    { at: 0, freq: G4, len: 0.12 },
    { at: 0.13, freq: C5, len: 0.12 },
    { at: 0.26, freq: E5, len: 0.12 },
    { at: 0.39, freq: G5, len: 0.3 },
    { at: 0.72, freq: E5, len: 0.13 },
    { at: 0.87, freq: G5, len: 0.8, vibrato: 5 },
  ].flatMap(horn),
  // Up an arpeggio to a ringing chord.
  win: [
    ...[C5, E5, G5].map((freq, i) => ({ at: i * 0.09, freq, len: 0.16, wave: "triangle" as const, vol: 0.3 })),
    ...[C6, E6, G6].map((freq, i) => ({ at: 0.27, freq, len: 1, wave: "triangle" as const, vol: i ? 0.14 : 0.3 })),
  ],
  // The sad trombone: wah, wah, wah, waaah.
  loss: [
    { at: 0, freq: D4, to: D4 * 0.97, len: 0.4 },
    { at: 0.45, freq: CS4, to: CS4 * 0.97, len: 0.4 },
    { at: 0.9, freq: C4, to: C4 * 0.97, len: 0.4 },
    { at: 1.35, freq: B3, len: 1.2, vibrato: 6 },
  ].flatMap((t) => horn({ bright: 1100, vol: 0.16, ...t })),
  // A mistake: two notes sliding down, the last one longer.
  fumble: [
    { at: 0, freq: E5, to: E5 * 0.8, len: 0.25, wave: "triangle" },
    { at: 0.28, freq: C5, to: C5 * 0.7, len: 0.6, wave: "triangle" },
  ],
  int: [
    { at: 0, freq: G5, to: G5 * 0.8, len: 0.25, wave: "triangle" },
    { at: 0.28, freq: D4 * 2, to: D4 * 1.4, len: 0.6, wave: "triangle" },
  ],
  kick: [{ at: 0, freq: B3, to: B3 * 0.6, len: 1, ...{ wave: "sawtooth" as const, vol: 0.12 } }],
};

function tone(c: AudioContext, out: AudioNode, start: number, t: Tone) {
  const at = start + t.at;
  const end = at + t.len;
  const vol = t.vol ?? 0.25;
  const osc = c.createOscillator();
  osc.type = t.wave ?? "sine";
  osc.frequency.setValueAtTime(t.freq, at);
  if (t.to) osc.frequency.exponentialRampToValueAtTime(t.to, end);
  const amp = c.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  if (t.shape === "held") {
    amp.gain.linearRampToValueAtTime(vol, at + 0.03);
    amp.gain.setValueAtTime(vol, end - 0.05);
    amp.gain.linearRampToValueAtTime(0.0001, end);
  } else {
    amp.gain.exponentialRampToValueAtTime(vol, at + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  let last: AudioNode = osc;
  if (t.bright) {
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(t.bright * 0.3, at);
    filter.frequency.linearRampToValueAtTime(t.bright, at + 0.06);
    osc.connect(filter);
    last = filter;
  }
  last.connect(amp).connect(out);
  if (t.vibrato) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(t.vibrato, at + Math.min(0.3, t.len / 2));
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at);
    lfo.stop(end);
  }
  osc.start(at);
  osc.stop(end + 0.05);
}

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (!ctx) {
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  return ctx;
}

/**
 * Nobody's turned the sounds off in this browser. Notifications don't have to be on: the banners' sounds are
 * for everyone (a notification's only comes with one anyway).
 */
const wanted = () => read();

// --- Recorded soundbites (public/sounds) -----------------------------------------

/** Each played from `from` to `to` seconds (the whole file by default, at most MAX_S). Without one, the tune. */
const CLIPS: Partial<Record<Sound, { src: string; from?: number; to?: number }>> = {
  touchdown: { src: "/sounds/touchdown.mp3" },
  win: { src: "/sounds/win.m4a", from: 0, to: 23 },
  loss: { src: "/sounds/loss.mp3" },
  chat: { src: "/sounds/chat.mp3" },
  ding: { src: "/sounds/ding.mp3" },
  fumble: { src: "/sounds/fumble.mp3" },
  int: { src: "/sounds/int.mp3" },
  kick: { src: "/sounds/kick.mp3" },
  trade: { src: "/sounds/trade.mp3" },
  tradeAccepted: { src: "/sounds/trade-accepted.mp3" },
  declined: { src: "/sounds/declined.mp3" },
  veto: { src: "/sounds/veto.mp3" },
  waiverWon: { src: "/sounds/waiver-won.mp3" },
  waiverLost: { src: "/sounds/waiver-lost.mp3" },
  out: { src: "/sounds/out.mp3" },
  mention: { src: "/sounds/mention.mp3" },
  oppTd: { src: "/sounds/opp-td.mp3" },
  bigTd: { src: "/sounds/big-td.mp3" },
  longFg: { src: "/sounds/long-fg.mp3" },
  clinched: { src: "/sounds/clinched.mp3" },
  dead: { src: "/sounds/dead.mp3", from: 0, to: 8.1 },
  champ: { src: "/sounds/champ.mp3", from: 0, to: 18.6 },
  toilet: { src: "/sounds/toilet.mp3" },
  high: { src: "/sounds/high.mp3" },
  low: { src: "/sounds/low.mp3" },
};
const MAX_S = 8;
/** How long a sound waits for its file before the tune plays instead (the service worker waits 1s). */
const LOAD_WAIT_MS = 600;

const loaded = new Map<string, Promise<AudioBuffer | null>>();
function load(c: AudioContext, src: string): Promise<AudioBuffer | null> {
  let p = loaded.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => c.decodeAudioData(b))
      .catch(() => null);
    loaded.set(src, p);
  }
  return p;
}
const preload = (c: AudioContext) => Object.values(CLIPS).forEach((x) => void load(c, x.src));

function playClip(
  c: AudioContext,
  out: AudioNode,
  start: number,
  buf: AudioBuffer,
  clip: { from?: number; to?: number },
) {
  const from = clip.from ?? 0;
  const len = Math.min((clip.to ?? buf.duration) - from, clip.to ? Infinity : MAX_S);
  // Every clip about as loud as the others.
  let peak = 0;
  const d = buf.getChannelData(0);
  for (let i = Math.floor(from * buf.sampleRate); i < Math.min(d.length, (from + len) * buf.sampleRate); i++)
    peak = Math.max(peak, Math.abs(d[i]));
  const amp = c.createGain();
  const vol = peak > 0 ? Math.min(3, 0.8 / peak) : 1;
  amp.gain.setValueAtTime(vol, start);
  amp.gain.setValueAtTime(vol, start + Math.max(0, len - 0.3));
  amp.gain.linearRampToValueAtTime(0.0001, start + len);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.connect(amp).connect(out);
  src.start(start, from, len);
  return src;
}

/** The recorded clip playing now, if any. */
let clipOn: AudioBufferSourceNode | null = null;

/** Plays one if it can be heard now. True once it's playing. */
async function play(sound: Sound | undefined, loadWait = LOAD_WAIT_MS): Promise<boolean> {
  if (!wanted() || document.visibilityState !== "visible") return false;
  const c = context();
  if (!c) return false;
  if (c.state !== "running") await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 300))]).catch(() => {});
  if (c.state !== "running") return false;
  const kind: Sound = sound && (sound in TUNES || sound in CLIPS) ? sound : "ding";
  const clip = CLIPS[kind];
  const buf = clip
    ? await Promise.race([load(c, clip.src), new Promise<null>((r) => setTimeout(() => r(null), loadWait))])
    : null;
  const out = c.createDynamicsCompressor();
  out.connect(c.destination);
  const start = c.currentTime + 0.02;
  if (clip && buf) {
    const src = playClip(c, out, start, buf, clip);
    clipOn = src;
    src.onended = () => {
      if (clipOn === src) clipOn = null;
    };
  } else for (const t of TUNES[kind] ?? TUNES.ding) tone(c, out, start, t);
  return true;
}

// --- With the gold banner (beta/LivePlay.tsx) --------------------------------------
// A touchdown's clip plays with its banner. The live points and the notification come separately, up to a
// minute or so apart, so whichever is first plays it and the other stays quiet. Opened from its notification,
// however much later, it always plays.

const played = new Set<string>();

/** The touchdown (touchdownId) or mistake (blunderId) a notification's link is for, if it is one. */
const touchdownIn = (url: unknown) => {
  if (typeof url !== "string" || !url.includes("#")) return null;
  const { touchdown, blunder } = splitTouchdown(parseHash(url.slice(url.indexOf("#"))).anchor);
  if (blunder) return blunderId(blunder.scorer, blunder.what, blunder.n);
  return touchdown && touchdownId(touchdown.scorer, touchdown.n);
};

/** Asks for a tap when the browser won't let the page make a sound yet (the app was closed until now). */
let offer: (replay: () => void, sound: Sound) => void = () => {};

/** Gets the clip ready ahead of a banner that's about to play. */
export function readyTouchdown(sound: Sound = "touchdown") {
  const c = wanted() ? context() : null;
  const clip = CLIPS[sound];
  if (c && clip) void load(c, clip.src);
}

/** A touchdown's banner came up by itself. */
export function touchdownSeen(id: string, sound: Sound = "touchdown") {
  if (!wanted() || played.has(id)) return;
  played.add(id);
  // Two at once: one clip is enough.
  if (clipOn) return;
  void play(sound, 1500).then((ok) => {
    // Not heard, so its notification can still make a sound.
    if (!ok) played.delete(id);
  });
}

let openedLast: number | null = null;
/** A touchdown's banner came up because its notification was tapped. `n` is that tap; `replay` plays both again. */
export function touchdownOpened(n: number, replay: () => void, sound: Sound = "touchdown") {
  // A row can be on the page twice (its phone and computer layouts).
  if (!wanted() || openedLast === n) return;
  openedLast = n;
  // Still playing from when the notification came in: start over with the banner.
  clipOn?.stop();
  clipOn = null;
  void play(sound, 1500).then((ok) => {
    if (!ok) offer(replay, sound);
  });
}

const OFFER_MS = 20_000;

/** Lets the site make its sounds: listens for the service worker, and readies the sound on a tap. */
export default function NotificationSound() {
  const [replay, setReplay] = useState<{ go: () => void; sound: Sound } | null>(null);
  useEffect(() => {
    offer = (go, sound) => setReplay({ go, sound });
    return () => {
      offer = () => {};
    };
  }, []);
  useEffect(() => {
    if (!replay) return;
    const t = window.setTimeout(() => setReplay(null), OFFER_MS);
    return () => window.clearTimeout(t);
  }, [replay]);
  useEffect(() => {
    // A phone only lets a page start making sound from a tap.
    const tapped = () => {
      if (!wanted()) return;
      const c = context();
      if (!c) return;
      // The soundbites load once, so one is ready when a banner or a notification comes in.
      preload(c);
      if (c.state === "running") return;
      c.resume().catch(() => {});
      const quiet = c.createBufferSource();
      quiet.buffer = c.createBuffer(1, 1, 22050);
      quiet.connect(c.destination);
      quiet.start();
    };
    // Off while the site isn't on screen.
    const shown = () => {
      if (!ctx) return;
      if (document.visibilityState === "visible") ctx.resume().catch(() => {});
      else ctx.suspend().catch(() => {});
    };
    const taps = ["pointerup", "touchend", "click", "keydown"] as const;
    for (const t of taps) window.addEventListener(t, tapped, { passive: true });
    document.addEventListener("visibilitychange", shown);
    return () => {
      for (const t of taps) window.removeEventListener(t, tapped);
      document.removeEventListener("visibilitychange", shown);
    };
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const heard = (e: MessageEvent) => {
      if (e.data?.type !== "ff-sound") return;
      const answer = e.ports[0];
      const id = touchdownIn(e.data.url);
      // Its animation too: over whatever page is open, or over the viewer's starters if his matchup is up.
      const sound = e.data.sound;
      if (!id && isFx(sound)) playFx(sound, typeof e.data.title === "string" ? e.data.title : undefined);
      if (!id && isTakeover(sound)) playTakeover(sound, null);
      // Its banner played it already: the notification comes in without a sound.
      if (id && played.has(id)) return answer?.postMessage(true);
      if (id) played.add(id);
      play(e.data.sound).then(
        (ok) => {
          if (id && !ok) played.delete(id);
          answer?.postMessage(ok);
        },
        () => answer?.postMessage(false),
      );
    };
    navigator.serviceWorker.addEventListener("message", heard);
    navigator.serviceWorker.startMessages();
    return () => navigator.serviceWorker.removeEventListener("message", heard);
  }, []);
  if (!replay) return null;
  return (
    // At the end of the page, over the matchup's window.
    <Portal>
      <Button
        variant="contained"
        size="large"
        startIcon={<VolumeUpIcon />}
        onClick={() => {
          setReplay(null);
          replay.go();
        }}
        sx={{
          position: "fixed",
          left: "50%",
          bottom: "calc(24px + env(safe-area-inset-bottom))",
          transform: "translateX(-50%)",
          zIndex: "snackbar",
          borderRadius: 99,
          whiteSpace: "nowrap",
          boxShadow: 8,
        }}
      >
        {replay.sound === "touchdown" ? "Hear the touchdown" : "Hear it"}
      </Button>
    </Portal>
  );
}
