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

/** "motw" is the Matchup of the Week: an earlier game picked to get the same treatment (MOTW). */
export type FinalKind = "champ" | "toilet" | "motw";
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

/** The Matchups of the Week, by league and week, and whether the intro is ready. */
const MOTW: { league: FinalLeague; week: number; managers: [string, string]; intro: boolean }[] = [
  // Second Season's Wild Card round: the two brothers.
  { league: "ss", week: 19, managers: ["Zachary", "Noah"], intro: true },
];
const motwEntry = (f: Pick<Final, "league" | "week">) => MOTW.find((m) => m.league === f.league && m.week === f.week);

/** Whether there's an intro to play: every final has one, and a Matchup of the Week once its movie is made. */
export const hasIntro = (f: Final) => f.kind !== "motw" || !!motwEntry(f)?.intro;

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
  return round && game ? gameAs(game, round.week, bracket, seeded, kind, league) : null;
}

/** A game of a bracket, once both teams in it are known. */
function gameAs(
  game: BracketGame,
  week: number,
  bracket: PostseasonBracket,
  seeded: SeededTeam[],
  kind: FinalKind,
  league: FinalLeague,
): Final | null {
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
  return { kind, week, teams: [x, y], scores: game.scores, decided, league };
}

/** The week's Matchup of the Week, from `week` on (the latest one, when there are several). */
export function motwOf(
  bracket: PostseasonBracket,
  seeded: SeededTeam[],
  league: FinalLeague,
  week: number,
): Final | null {
  const pick = MOTW.filter((m) => m.league === league && m.week <= week).sort((a, b) => b.week - a.week)[0];
  for (const game of bracket.rounds.find((r) => r.week === pick?.week)?.games ?? []) {
    const f = gameAs(game, pick.week, bracket, seeded, "motw", league);
    if (f && f.teams.every((t) => pick.managers.includes(t.manager))) return f;
  }
  return null;
}

/** As if it's over (usePretend): the first team wins 121.42 to 109.86 (never in the live site). */
function pretendOver(f: Final | null): Final | null {
  if (!f || f.decided) return f;
  const scores: [number, number] = [121.42, 109.86];
  return { ...f, scores, decided: f.kind === "toilet" ? f.teams[1].manager : f.teams[0].manager };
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

/** Each kind of final, when there is one. */
export type Finals = Record<FinalKind, Final | null>;

export function finalsOf(brackets: BetaBracketData | null, league: FinalLeague): Finals {
  if (!brackets) return { champ: null, toilet: null, motw: null };
  return {
    champ: finalOf(brackets.playoffs, brackets.seeded, "champ", league),
    toilet: finalOf(brackets.toiletbowl, brackets.seeded, "toilet", league),
    motw: motwOf(brackets.playoffs, brackets.seeded, league, brackets.live.week),
  };
}

/** The finals, from brackets the caller already has. */
export function useFinalsOf(brackets: BetaBracketData | null): Finals {
  const { league, second } = useBeta();
  const pretend = usePretend();
  const f = finalsOf(brackets, league ? "site" : second ? "ss" : "beta");
  return pretend ? { champ: pretendOver(f.champ), toilet: pretendOver(f.toilet), motw: pretendOver(f.motw) } : f;
}

export function useFinals(): Finals {
  return useFinalsOf(useBetaBrackets());
}

/** The final this matchup is, if it's one of them. */
export function useFinalFor(week: number, a: string, b: string): Final | null {
  const { champ, toilet, motw } = useFinals();
  for (const f of [champ, toilet, motw])
    if (f && f.week === week && [a, b].every((m) => f.teams.some((t) => t.manager === m))) return f;
  return null;
}

const FinalsBracket = lazy(() => import("./FinalsBracket"));
export const FinalsBanner = lazy(() => import("./FinalsBanner"));
export const FinalsWindow = lazy(() => import("./FinalsWindow"));
export const FinalsIntro = lazy(() => import("./FinalsIntro"));

type BracketProps = ComponentProps<typeof BracketView>;

/** A bracket, with its final dressed up once both teams in it are known, and its Matchup of the Week. */
export function DecoratedBracket({ final, motw = null, ...props }: BracketProps & { final: Final | null; motw?: Final | null }) {
  if (!final && !motw) return <BracketView {...props} />;
  return (
    <Suspense fallback={<BracketView {...props} />}>
      <FinalsBracket final={final} motw={motw} {...props} />
    </Suspense>
  );
}

/** Which final's intro has played in this session (tab), so it plays once. */
export const introKey = (f: Final) =>
  `ff:finals-intro:${f.league}:${f.week}:${f.teams.map((t) => t.manager).join("-")}`;

/** Notes that its intro has been watched: in this session, and (the league site and the beta) on this device. */
function markIntro(f: Final) {
  try {
    sessionStorage.setItem(introKey(f), "1");
    if (f.league !== "ss") localStorage.setItem(introKey(f), "1");
  } catch {}
}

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
  return (Object.keys(INTRO_ANCHOR) as FinalKind[]).find((k) => INTRO_ANCHOR[k] === anchor) ?? null;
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
  if (!final || !hasIntro(final)) return null;
  return (
    <Suspense fallback={null}>
      <LinkedIntro
        key={kind}
        final={final}
        onDone={() => {
          markIntro(final);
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
  return final.decided || !hasIntro(final) ? null : <IntroOnce key={introKey(final)} final={final} />;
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
          markIntro(final);
          setShow(false);
        }}
      />
    </Suspense>
  );
}
