"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Portal from "@mui/material/Portal";
import Typography from "@mui/material/Typography";
import { isFx, isLineupFx, isTakeover, type FxSound, type TakeoverSound } from "@/lib/notify/sound";
import { previewArrival } from "./beta/ArrivalFx";
import { previewInjury } from "./beta/InjuryFx";
import { playLineupCheck } from "./beta/LineupFx";
import { playTakeover } from "./beta/MatchupTakeover";
import { STILL, move, rain, rays, type Look } from "./MomentFxParts";
import { TICKER_MS, Ticker } from "./MomentFxStyles";

// The animation a moment plays over whatever page is open, when its notification comes in (NotificationSound.tsx)
// or as the page opens from it (?fx= in the link, see withFx): a trade accepted takes the whole screen, the
// other trade and waiver notes and a starter ruled Out drop a breaking-news bar in at the top. It takes no taps
// and clears itself; the note stays in the bell to read in full. With reduced motion it holds still.

type Fx = FxSound;

interface Shown {
  fx: Fx;
  /** The notification's title. */
  caption?: string;
  n: number;
  /** Another bar than the moment's own, to try one out (window.ffBar). */
  bar?: Bar;
}

type Bar = { icon: string; head: string; color: string };

let showFx: (s: Shown) => void = () => {};
let count = 0;

/** Plays a moment's animation (one at a time: a new one replaces what's up). */
export function playFx(fx: Fx, caption?: string) {
  showFx({ fx, caption, n: ++count });
}

/** The breaking-news bar's emoji and headline, for everything but a trade accepted. */
const BAR: Record<Exclude<Fx, FullScreen>, Bar> = {
  trade: { icon: "💼", head: "DEAL… OR NO DEAL?", color: "#ffd54f" },
  declined: { icon: "👢", head: "GET OUT!", color: "#ff5252" },
  veto: { icon: "🛑", head: "VETOED", color: "#ff1744" },
  tradeFailed: { icon: "💥", head: "IT FELL THROUGH", color: "#ff5252" },
  tradeWithdrawn: { icon: "🐔", head: "CHICKENED OUT", color: "#ffd54f" },
  tradeExpired: { icon: "🦗", head: "CRICKETS", color: "#aed581" },
  tradeReview: { icon: "⚖️", head: "YOUR HONOR", color: "#ffd54f" },
  tradeRoom: { icon: "📦", head: "MAKE ROOM", color: "#ffb74d" },
  waiverWon: { icon: "🏡", head: "IT'S FREE REAL ESTATE", color: "#69f0ae" },
  waiverLost: { icon: "💸", head: "MISSION FAILED", color: "#b0bec5" },
  out: { icon: "🚑", head: "OOF. HE'S OUT.", color: "#ff7043" },
};

/** The moments that take the whole screen: a trade accepted, and one going through after its review. */
type FullScreen = "tradeAccepted" | "tradeDone";
const isFull = (fx: Fx): fx is FullScreen => fx === "tradeAccepted" || fx === "tradeDone";

/**
 * A trade accepted: the whole screen. A handshake slams down under turning rays and money rains (picked by
 * Isaiah, Dec 2026).
 */
const TRADE_ACCEPTED: Look = {
  head: "IT'S A DEAL!",
  sub: "Your trade was accepted",
  color: "#ffd54f",
  back: "radial-gradient(ellipse at 50% 35%, #1b5e20 0%, #03140a 80%)",
  ms: 4600,
  art: (ms) => [
    rays("taRays", ms, "#ffd54f", 0.14),
    move("taHands", "🤝", "7rem", ms, {
      "0%": { t: "scale(0) rotate(-30deg)", o: 0 },
      "14%": { t: "scale(1.3) rotate(6deg)", o: 1 },
      "20%": { t: "scale(.95) rotate(-3deg)", o: 1 },
      "26%, 100%": { t: "scale(1) rotate(0)", o: 1 },
    }),
    ...rain(["💵", "💰"], 22, ms),
  ],
};

/** A trade going through after its review: the same, saying so. */
const TRADE_DONE: Look = { ...TRADE_ACCEPTED, head: "IT'S OFFICIAL!", sub: "Your trade went through" };

const msOf = (s: Shown) => (isFull(s.fx) ? TRADE_ACCEPTED.ms : TICKER_MS);

/** The animations' stage: mounted once (src/app/layout.tsx), over everything. */
export default function MomentFx() {
  const [shown, setShown] = useState<Shown | null>(null);
  useEffect(() => {
    showFx = setShown;
    // Opened from a notification: its animation, once (taken out of the address so a reload doesn't repeat it).
    const url = new URL(window.location.href);
    const fx = url.searchParams.get("fx");
    if (isFx(fx) || isTakeover(fx) || isLineupFx(fx)) {
      url.searchParams.delete("fx");
      window.history.replaceState(window.history.state, "", url);
      // After the page has drawn, so it plays over what the note opened; on the viewer's own starters once the
      // matchup it opened is up; on My Team's rows once the lineup is up.
      if (isTakeover(fx)) playTakeover(fx, null, { wait: true });
      else if (isLineupFx(fx)) window.setTimeout(() => playLineupCheck(), 1500);
      else window.setTimeout(() => playFx(fx), 600);
    }
    // Lets the commissioner (and the browser checks) run any of them: window.ffFx("tradeAccepted"), and
    // window.ffTakeover("clinched", "Isaiah") over that manager's starters on the open matchup, and
    // window.ffInjury("out", "Jahmyr Gibbs") on that player's rows (no name: the row nearest the middle), and
    // window.ffArrival("waiver" or "trade") the same way (a player joining a roster, ArrivalFx.tsx), and
    // window.ffLineup() on My Team's rows with something wrong (ffLineup(true): on the first three starters), and
    // window.ffBar("trade", { icon, head, color }) to try another breaking-news bar.
    Object.assign(window, {
      ffFx: playFx,
      ffLineup: (demo = false) => playLineupCheck(demo),
      ffBar: (fx: Exclude<Fx, FullScreen>, bar: Bar, caption?: string) => showFx({ fx, bar, caption, n: ++count }),
      ffTakeover: (moment: TakeoverSound, manager: string | null = null) => playTakeover(moment, manager),
      ffInjury: previewInjury,
      ffArrival: previewArrival,
    });
    return () => {
      showFx = () => {};
    };
  }, []);
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setShown((s) => (s === shown ? null : s)), msOf(shown));
    return () => window.clearTimeout(t);
  }, [shown]);
  if (!shown) return null;
  if (!isFull(shown.fx)) {
    const bar = shown.bar ?? BAR[shown.fx];
    return (
      <Portal>
        <Ticker key={shown.n} fx={shown.fx} icon={bar.icon} head={bar.head} color={bar.color} caption={shown.caption} />
      </Portal>
    );
  }
  const look = shown.fx === "tradeDone" ? TRADE_DONE : TRADE_ACCEPTED;
  return (
    <Portal>
      <Box
        key={shown.n}
        aria-live="polite"
        role="status"
        data-fx={shown.fx}
        sx={{
          position: "fixed",
          inset: 0,
          zIndex: 2000,
          pointerEvents: "none",
          overflow: "hidden",
          background: look.back,
          "@keyframes ffFxStage": {
            "0%": { opacity: 0 },
            "6%, 88%": { opacity: 1 },
            "100%": { opacity: 0 },
          },
          animation: `ffFxStage ${look.ms}ms ease-in-out both`,
        }}
      >
        {look.art(look.ms)}
        <Box
          sx={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "60%",
            px: 2,
            textAlign: "center",
          }}
        >
          <Typography
            component="p"
            sx={{
              fontFamily: (t) => t.typography.h2.fontFamily,
              fontWeight: 800,
              fontSize: { xs: "2.1rem", sm: "3.2rem" },
              lineHeight: 1.05,
              letterSpacing: "0.03em",
              color: look.color,
              textShadow: `0 0 18px ${look.color}88, 0 3px 6px rgba(0,0,0,.8)`,
              "@keyframes ffFxHead": {
                "0%, 12%": { transform: "scale(2.4)", opacity: 0 },
                "22%": { transform: "scale(.92)", opacity: 1 },
                "28%, 100%": { transform: "scale(1)", opacity: 1 },
              },
              animation: `ffFxHead ${look.ms}ms ease-out both`,
              [STILL]: { animation: "none" },
            }}
          >
            {look.head}
          </Typography>
          {look.sub && (
            <Typography sx={{ mt: 1, color: "rgba(255,255,255,.8)", fontStyle: "italic", fontSize: "1rem" }}>
              {look.sub}
            </Typography>
          )}
          {shown.caption && (
            <Typography sx={{ mt: 1.5, color: "#fff", fontWeight: 700, fontSize: { xs: "0.95rem", sm: "1.1rem" } }}>
              {shown.caption}
            </Typography>
          )}
        </Box>
      </Box>
    </Portal>
  );
}
