// What a change on ESPN's injury report means for a player: ruled Out (or put on injured reserve), a Questionable
// or Doubtful player cleared to play, or a player coming off injured reserve. The rows animate for it on every site
// (src/components/beta/InjuryFx.tsx) and the league site sends a note (lambda/auth/league.ts).

export type InjuryMoment = "out" | "cleared" | "activated";

/**
 * Where the report has him: not on it, or Active, Healthy or Probable ("ok"); Questionable or Doubtful ("q");
 * Out; Injured Reserve ("ir"); or something else (suspended, PUP...).
 */
export type InjuryClass = "ok" | "q" | "out" | "ir" | "other";

export function injuryClass(status: string | null | undefined): InjuryClass {
  const s = (status ?? "").trim().toLowerCase();
  if (!s || s === "active" || s === "healthy" || s === "probable") return "ok";
  if (s === "questionable" || s === "doubtful") return "q";
  if (s === "out") return "out";
  if (s === "injured reserve") return "ir";
  return "other";
}

/** What going from one to the other is, if it's one of the moments. */
export function injuryMoment(before: InjuryClass, after: InjuryClass): InjuryMoment | null {
  if ((after === "out" || after === "ir") && before !== "out" && before !== "ir") return "out";
  if (before === "q" && after === "ok") return "cleared";
  // Off IR: back healthy, or listed Questionable or Doubtful for his first game back.
  if (before === "ir" && (after === "ok" || after === "q")) return "activated";
  return null;
}

/**
 * The moments between two looks at the same players (by nameKey), for the players in both. Nothing when it's
 * more than `most` at once: that's the report being swapped out or coming back short, not news.
 */
export function injuryMoments(
  before: Record<string, InjuryClass>,
  after: Record<string, InjuryClass>,
  most = 12,
): Map<string, InjuryMoment> {
  const found = new Map<string, InjuryMoment>();
  for (const [key, now] of Object.entries(after)) {
    const was = before[key];
    const moment = was === undefined ? null : injuryMoment(was, now);
    if (moment) found.set(key, moment);
  }
  return found.size > most ? new Map() : found;
}
