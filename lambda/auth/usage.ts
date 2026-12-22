import { COMMISSIONER } from "../../src/content/managers";
import type { Site, UsageReport, UsageRow } from "../../src/lib/usage/types";
import { type AuthResult, type AuthStore, MANAGER_NAMES, SESSION_SECONDS } from "./core";

// Usage counts for the commissioner: each page load sends a "visit" ping, then one "minute" ping
// a minute while the page is open and in view. Counted per manager, per site, per day.

export const LEAGUE_TZ = "America/Denver";

/** The league's calendar day for a time, YYYY-MM-DD. */
export const dayOf = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: LEAGUE_TZ }).format(ms);

/** Records a ping. Not logged in still counts on the league site (as ""); the beta needs a login. */
export async function pingUsage(
  store: AuthStore,
  manager: string | null,
  body: Record<string, unknown>,
): Promise<AuthResult> {
  const site = body.site;
  if (site !== "main" && site !== "beta" && site !== "ss") return { status: 400, body: { error: "Unknown site." } };
  const visits = body.visit === true ? 1 : 0;
  const minutes = body.minute === true ? 1 : 0;
  if ((visits || minutes) && (manager || site === "main")) {
    const now = Date.now();
    await store.addUsage(manager ?? "", site as Site, dayOf(now), visits, minutes, now);
  }
  return { status: 200, body: { ok: true } };
}

/** The commissioner's report: accounts and logins, then each site's use, all time and today. */
export async function getUsage(store: AuthStore, manager: string): Promise<AuthResult> {
  if (manager !== COMMISSIONER) return { status: 403, body: { error: "Only the commissioner can see usage." } };
  const [accounts, sessions, days] = await Promise.all([store.listAccounts(), store.listSessions(), store.listUsage()]);
  const now = Date.now();
  const today = dayOf(now);

  const live = sessions.filter((s) => s.expiresAt > now / 1000);
  const report: UsageReport = {
    today,
    timeZone: LEAGUE_TZ,
    since: days.length ? days.map((d) => d.day).sort()[0] : null,
    accounts: MANAGER_NAMES.map((m) => {
      const mine = live.filter((s) => s.manager === m);
      return {
        manager: m,
        hasAccount: accounts.some((a) => a.manager === m),
        // A session lasts SESSION_SECONDS from its login, so its expiry says when the login was.
        lastLogin: mine.length ? Math.max(...mine.map((s) => (s.expiresAt - SESSION_SECONDS) * 1000)) : null,
        loggedIn: mine.length,
      };
    }),
    main: rows(days, "main", today),
    beta: rows(days, "beta", today),
    ss: rows(days, "ss", today),
  };
  return { status: 200, body: report as unknown as Record<string, unknown> };
}

function rows(days: Awaited<ReturnType<AuthStore["listUsage"]>>, site: Site, today: string): UsageRow[] {
  const by = new Map<string, UsageRow>();
  for (const d of days) {
    if (d.site !== site) continue;
    const r = by.get(d.manager) ?? {
      manager: d.manager,
      visits: 0,
      minutes: 0,
      todayVisits: 0,
      todayMinutes: 0,
      days: 0,
      lastSeen: 0,
    };
    r.visits += d.visits;
    r.minutes += d.minutes;
    if (d.day === today) {
      r.todayVisits += d.visits;
      r.todayMinutes += d.minutes;
    }
    r.days += 1;
    r.lastSeen = Math.max(r.lastSeen, d.lastAt);
    by.set(d.manager, r);
  }
  return [...by.values()].sort((a, b) => b.minutes - a.minutes || b.visits - a.visits);
}
