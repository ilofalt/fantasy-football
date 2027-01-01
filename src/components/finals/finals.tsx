"use client";

import { lazy, Suspense, useEffect, useState, useSyncExternalStore, type ComponentProps } from "react";
import BracketView from "@/components/BracketView";
import type { BracketGame, PostseasonBracket } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";
import { useBeta } from "@/components/beta/BetaContext";
import { useBetaBrackets, type BetaBracketData } from "@/components/beta/useBrackets";
import { parseHash, permalinkHash } from "@/lib/permalink";
import { INTRO_ANCHOR, sharePath } from "@/lib/share/paths";

// The two biggest games of the year, the Championship and the Toilet Bowl, get their own look: a banner on
// the bracket page, the final games dressed up in the brackets, a themed matchup window, and an intro that
// plays the first time someone opens one of them in a session. Only this file is part of the pages' own
// download: the rest (./FinalsBracket, ./FinalsBanner, ./FinalsWindow, ./FinalsIntro) loads when a final
// is on screen. The same goes for the league site, the beta and Second Season (which has no Toilet Bowl).

export type FinalKind = "champ" | "toilet";
export type FinalLeague = "site" | "beta" | "ss";

export interface Final {
  kind: FinalKind;
  week: number;
  /** The two finalists, in the bracket's order (the higher seed first). */
  teams: [SeededTeam, SeededTeam];
  /** In the order of `teams`, once the game is over. */
  scores?: [number, number];
  /** Once it's over: who won it all, or (Toilet Bowl) who lost it. */
  decided?: string;
  league: FinalLeague;
}

const slotSeed = (g: BracketGame, i: 0 | 1) => ("seed" in g.slots[i] ? (g.slots[i] as { seed: number }).seed : Infinity);

/** The last game of a bracket, once both teams in it are known. */
export function finalOf(
  bracket: PostseasonBracket,
  seeded: SeededTeam[],
  kind: FinalKind,
  league: FinalLeague,
): Final | null {
  const round = bracket.rounds[bracket.rounds.length - 1];
  const game = round?.games.length === 1 ? round.games[0] : undefined;
  if (!round || !game) return null;
  const [x, y] = game.slots.map((s) => ("seed" in s ? seeded.find((t) => t.seed === s.seed) : undefined));
  if (!x || !y) return null;
  let decided: string | undefined;
  if (game.scores) {
    const [p, q] = game.scores;
    // Higher score wins; a tie goes to the higher seed.
    const w = p !== q ? (p > q ? 0 : 1) : slotSeed(game, 0) <= slotSeed(game, 1) ? 0 : 1;
    const pick = bracket.advances === "winner" ? w : 1 - w;
    decided = (pick === 0 ? x : y).manager;
  }
  return { kind, week: round.week, teams: [x, y], scores: game.scores, decided, league };
}

/** As if it's over (usePretend): the first team wins 121.42 to 109.86 (never in the live site). */
function pretendOver(f: Final | null): Final | null {
  if (!f || f.decided) return f;
  const scores: [number, number] = [121.42, 109.86];
  return { ...f, scores, decided: f.kind === "champ" ? f.teams[0].manager : f.teams[1].manager };
}

const subscribeStored = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** `npm run dev` only: localStorage "ff:finals-pretend" set to "over" shows both finals as if they're over. */
const usePretend = () =>
  useSyncExternalStore(
    subscribeStored,
    () => process.env.NODE_ENV === "development" && localStorage.getItem("ff:finals-pretend") === "over",
    () => false,
  );

export function finalsOf(brackets: BetaBracketData | null, league: FinalLeague) {
  if (!brackets) return { champ: null, toilet: null };
  return {
    champ: finalOf(brackets.playoffs, brackets.seeded, "champ", league),
    toilet: finalOf(brackets.toiletbowl, brackets.seeded, "toilet", league),
  };
}

/** Both finals, from brackets the caller already has. */
export function useFinalsOf(brackets: BetaBracketData | null): { champ: Final | null; toilet: Final | null } {
  const { league, second } = useBeta();
  const pretend = usePretend();
  const f = finalsOf(brackets, league ? "site" : second ? "ss" : "beta");
  return pretend ? { champ: pretendOver(f.champ), toilet: pretendOver(f.toilet) } : f;
}

export function useFinals(): { champ: Final | null; toilet: Final | null } {
  return useFinalsOf(useBetaBrackets());
}

/** The final this matchup is, if it's one of them. */
export function useFinalFor(week: number, a: string, b: string): Final | null {
  const { champ, toilet } = useFinals();
  for (const f of [champ, toilet])
    if (f && f.week === week && [a, b].every((m) => f.teams.some((t) => t.manager === m))) return f;
  return null;
}

const FinalsBracket = lazy(() => import("./FinalsBracket"));
export const FinalsBanner = lazy(() => import("./FinalsBanner"));
export const FinalsWindow = lazy(() => import("./FinalsWindow"));
export const FinalsIntro = lazy(() => import("./FinalsIntro"));

type BracketProps = ComponentProps<typeof BracketView>;

/** A bracket, with its final dressed up once both teams in it are known. */
export function DecoratedBracket({ final, ...props }: BracketProps & { final: Final | null }) {
  if (!final) return <BracketView {...props} />;
  return (
    <Suspense fallback={<BracketView {...props} />}>
      <FinalsBracket final={final} {...props} />
    </Suspense>
  );
}

/** Which final's intro has played in this session (tab), so it plays once. */
export const introKey = (f: Final) =>
  `ff:finals-intro:${f.league}:${f.week}:${f.teams.map((t) => t.manager).join("-")}`;

/** A link that plays this final's intro. The league site's is a share page, so a text or chat previews it. */
export function introLink(f: Final): string {
  const { origin, pathname } = window.location;
  const anchor = INTRO_ANCHOR[f.kind];
  return f.league === "site" ? `${origin}${sharePath("bracket", anchor)}` : `${origin}${pathname}${permalinkHash("bracket", anchor)}`;
}

const LinkedIntro = lazy(() => import("./LinkedIntro"));

const linkedKind = (): FinalKind | null => {
  const { tab, anchor } = parseHash(window.location.hash);
  if (tab !== "bracket") return null;
  return anchor === INTRO_ANCHOR.champ ? "champ" : anchor === INTRO_ANCHOR.toilet ? "toilet" : null;
};

/** Plays the intro whose link opened the page (introLink), over the Playoffs page. */
export function LinkedIntroGate() {
  const [kind, setKind] = useState<FinalKind | null>(null);
  useEffect(() => {
    const sync = () => setKind(linkedKind());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const finals = useFinals();
  const final = kind && finals[kind];
  if (!final) return null;
  return (
    <Suspense fallback={null}>
      <LinkedIntro
        key={kind}
        final={final}
        onDone={() => {
          try {
            sessionStorage.setItem(introKey(final), "1");
          } catch {}
          // Off the address, so a reload doesn't play it again.
          window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#bracket`);
          setKind(null);
        }}
      />
    </Suspense>
  );
}

/** The final's intro, the first time it's opened in a session, until it's decided (then the window celebrates). */
export function FinalsIntroGate({ final }: { final: Final }) {
  return final.decided ? null : <IntroOnce key={introKey(final)} final={final} />;
}

function IntroOnce({ final }: { final: Final }) {
  const key = introKey(final);
  // Only ever drawn in the browser (in the matchup window, opened by a tap).
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem(key);
    } catch {
      // No storage (private mode): skip it rather than play it every time.
      return false;
    }
  });
  if (!show) return null;
  return (
    <Suspense fallback={null}>
      <FinalsIntro
        final={final}
        onDone={() => {
          try {
            sessionStorage.setItem(key, "1");
          } catch {}
          setShow(false);
        }}
      />
    </Suspense>
  );
}
