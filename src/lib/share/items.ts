// What a shared link to one item looks like in a text or a chat: each copy-link button on the
// league site has a page at /s/<tab>/<anchor>.html with this item's own title, summary and
// picture, so the preview shows the story, trade or award instead of the site's general picture.
// The page then opens the site at that item. Built at build time from the same content the tabs show.

import { news, type NewsArticle } from "@/content/news";
import { historyArticles } from "@/content/historyCorner";
import { seasonRecaps } from "@/content/previousSeasons";
import { history } from "@/content/history";
import { tradeHistory } from "@/content/tradeHistory";
import { trades } from "@/content/trades";
import { weeklyData } from "@/content/weekly";
import {
  CURRENT_WEEK,
  managerDropRecords,
  managerWaiverRecords,
  seasonDrops,
  seasonPickups,
  weekDrops,
  weekPickups,
} from "@/content/waivers";
import { allManagers, headToHead, managerGames, recordText, seasonLines, slug, tally } from "@/lib/history/stats";
import { buildReport, managerLines, type ReportCard } from "@/lib/weekly/report";
import { formatPoints } from "@/lib/trades/score";
import { whatIf } from "@/lib/trades/whatIf";
import { INTRO_ANCHOR } from "./paths";

export interface ShareItem {
  /** The permalink's tab and anchor, as in "#<tab>/<anchor>". */
  tab: string;
  anchor: string;
  /** Small line above the title, e.g. "Recap · Dec 21, 2026". */
  kicker: string;
  title: string;
  /** Shown after the title in the page's title text; left out of the picture. */
  emoji?: string;
  /** One or two sentences under the title. */
  description: string;
  /** Its own 1200x630 preview picture, instead of the one drawn from its words (src/app/og). */
  image?: string;
}

export { SITE_URL, shareImagePath, sharePath } from "./paths";

const SEASON = Math.max(...history.games.map((g) => g.year));

function dateText(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** At most `max` characters, cut at a word and ended with an ellipsis. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–—-]+$/, "")}…`;
}

const listText = (names: string[]) =>
  names.length <= 2 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

const article = (tab: string, kicker: string) => (a: NewsArticle) => ({
  tab,
  anchor: a.id,
  kicker,
  title: a.title,
  description: a.dek,
});

function newsItems(): ShareItem[] {
  return news.map((a) => article("news", `${a.category} · ${dateText(a.date)}`)(a));
}

// No leader or numbers here: scores move during games, after this is built.
function standingsItems(): ShareItem[] {
  return [
    {
      tab: "standings",
      anchor: "standings",
      kicker: "Standings",
      title: `${SEASON} standings`,
      description: "Every team's record and points, and who made the playoffs or the Toilet Bowl.",
    },
    {
      tab: "standings",
      anchor: "points-race",
      kicker: "Standings",
      title: "Most Points race",
      description: "Total points from Week 1 through Week 17, byes included. The winner gets their dues back.",
    },
  ];
}

function historyItems(): ShareItem[] {
  return [
    {
      tab: "history",
      anchor: "all-time",
      kicker: "History Corner",
      title: "All-time standings",
      description: "Every manager's career record since 2022, with titles, playoff trips and last-place finishes.",
    },
    ...historyArticles.map(article("history", "History Corner")),
    ...seasonRecaps.map((s) => article("seasons", "Previous Seasons")(s.recap)),
  ];
}

/** The numbers behind an award, when its text doesn't already give them. */
function cardDetail(card: ReportCard): string {
  const has = (s: string) => card.text.includes(s);
  if (card.kind === "player") {
    const p = card.player;
    const who = has(p.name) ? "" : `${p.name}, ${p.position} · ${p.nflTeam}: `;
    return has(formatPoints(p.points)) ? "" : `${who}${formatPoints(p.points)} points.`;
  }
  if (card.kind === "manager") return has(formatPoints(card.points)) ? "" : `${formatPoints(card.points)} points.`;
  const { winner: w, loser: l } = card;
  return has(formatPoints(w.points))
    ? ""
    : `${w.manager} ${formatPoints(w.points)}, ${l.manager} ${formatPoints(l.points)}.`;
}

function reportItems(): ShareItem[] {
  const week = weeklyData[0];
  const kicker = `Week ${week.week} Report`;
  const lines = managerLines(week).sort((a, b) => b.efficiency - a.efficiency);
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const best = lines[0];
  const worst = lines[lines.length - 1];
  return [
    ...buildReport(week).map((card) => ({
      tab: "report",
      anchor: card.id,
      kicker,
      title: card.title,
      emoji: card.emoji,
      description: `${card.text} ${cardDetail(card)}`.trim(),
    })),
    {
      tab: "report",
      anchor: "lineup-efficiency",
      kicker,
      title: "Lineup efficiency",
      description:
        `How close each manager came to their perfect lineup. ` +
        `Best: ${best.manager}, ${pct(best.efficiency)}. Worst: ${worst.manager}, ${pct(worst.efficiency)}.`,
    },
  ];
}

function tradeItems(): ShareItem[] {
  const items: ShareItem[] = trades.map((trade) => {
    const [a, b] = trade.sides;
    const sides = whatIf(trade, trades, weeklyData, history.games, Number(trade.date.slice(0, 4)));
    const got = (s: typeof a) => `${s.manager} got ${listText(s.received.map((p) => p.name))}`;
    const winsText = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? "win" : "wins"}`;
    const effect = (s: (typeof sides)[number]) =>
      s.winsGained > 0
        ? `won ${s.manager} ${winsText(s.winsGained)}`
        : s.winsGained < 0
          ? `cost ${s.manager} ${winsText(s.winsGained)}`
          : `changed no games for ${s.manager}`;
    const games = sides.every((s) => s.winsGained === 0)
      ? "It didn't change a game for either team."
      : `It ${effect(sides[0])} and ${effect(sides[1])}.`;
    return {
      tab: "trades",
      anchor: trade.id,
      kicker: `Track Trades · ${dateText(trade.date)}`,
      title: `${a.manager} and ${b.manager} trade`,
      // The outcome before the players, so a long trade loses names at the cut, not the verdict.
      description: `${trade.headline} ${games} ${got(a)}; ${got(b)}.`,
    };
  });
  return [
    {
      tab: "trades",
      anchor: "all-trades",
      kicker: "Track Trades",
      title: `All ${trades.length} trades of ${SEASON}`,
      description: "Who's ahead on points in every trade this season, and whether it won or cost each side games.",
    },
    {
      tab: "trades",
      anchor: "trade-leaderboard",
      kicker: "Track Trades",
      title: "Trade leaderboard",
      description: "Every manager's trades added up: points gained or given away, and the games they won or cost.",
    },
    article("trades", "Track Trades")(tradeHistory),
    ...items,
  ];
}

function waiverItems(): ShareItem[] {
  const kicker = "Waiver Wire";
  const top = <T>(xs: T[], f: (x: T) => number) => [...xs].sort((x, y) => f(y) - f(x))[0];
  const pick = (xs: typeof weekPickups) => {
    const p = top(xs, (x) => x.points);
    return p ? ` Top: ${p.player}, ${formatPoints(p.points)} for ${p.manager}.` : "";
  };
  const drop = (xs: typeof weekDrops) => {
    const d = top(xs, (x) => x.pointsAfter);
    return d ? ` Worst: ${d.manager} dropping ${d.player}, ${formatPoints(d.pointsAfter)} after.` : "";
  };
  const wire = top(managerWaiverRecords, (m) => m.points);
  const away = top(managerDropRecords, (m) => m.pointsGivenAway);
  return [
    {
      tab: "waivers",
      anchor: "week-pickups",
      kicker,
      title: `Best pickups of Week ${CURRENT_WEEK}`,
      description: `Players added this week, by points this week.${pick(weekPickups)}`,
    },
    {
      tab: "waivers",
      anchor: "season-pickups",
      kicker,
      title: "Best pickups of the season",
      description: `Total points for the team that added him.${pick(seasonPickups)}`,
    },
    {
      tab: "waivers",
      anchor: "wire-records",
      kicker,
      title: "Who works the wire best",
      description:
        "Points from pickups, number of pickups, and FAAB spent this season." +
        (wire ? ` Leader: ${wire.manager}, ${formatPoints(wire.points)} points from ${wire.pickups} pickups.` : ""),
    },
    {
      tab: "waivers",
      anchor: "week-drops",
      kicker,
      title: `Worst drops of Week ${CURRENT_WEEK}`,
      description: `Players dropped this week, by what they scored after.${drop(weekDrops)}`,
    },
    {
      tab: "waivers",
      anchor: "season-drops",
      kicker,
      title: "Worst drops of the season",
      description: `Everything a player scored after he was dropped.${drop(seasonDrops)}`,
    },
    {
      tab: "waivers",
      anchor: "points-given-away",
      kicker,
      title: "Points given away",
      description:
        "Total points every player a manager dropped went on to score." +
        (away ? ` Most: ${away.manager}, ${formatPoints(away.pointsGivenAway)} from ${away.drops} drops.` : ""),
    },
  ];
}

const { current, former } = allManagers(history);
const everyone = [...current, ...former];

function managerItems(): ShareItem[] {
  return everyone.map((name) => {
    const seasons = seasonLines(history, name);
    const regular = tally(managerGames(history, name, ["regular"]));
    const titles = seasons.filter((s) => s.champion).map((s) => s.year);
    const years = seasons.length
      ? `${seasons[0].year}${seasons.length > 1 ? `–${seasons[seasons.length - 1].year}` : ""}`
      : "";
    const trips = seasons.filter((s) => s.madePlayoffs).length;
    return {
      tab: "managers",
      anchor: slug(name),
      kicker: current.includes(name) ? `Manager · ${years}` : `Former manager · ${years}`,
      title: name,
      description:
        `${recordText(regular)} in the regular season, ${trips} playoff ${trips === 1 ? "trip" : "trips"}` +
        (titles.length
          ? `, ${titles.length === 1 ? "champion" : `${titles.length}-time champion`} (${titles.join(", ")}).`
          : ".") +
        " Career, rivals and best and worst weeks.",
    };
  });
}

function rivalryItems(): ShareItem[] {
  const kicker = "Rivalries";
  const pairs: ShareItem[] = [];
  for (const a of everyone)
    for (const b of everyone) {
      if (a === b) continue;
      const h = headToHead(history, a, b);
      const r = h.overall;
      const ties = r.ties ? `-${r.ties}` : "";
      const series =
        r.games === 0
          ? "They've never played."
          : r.wins === r.losses
            ? `All-time series tied ${r.wins}-${r.losses}${ties}.`
            : r.wins > r.losses
              ? `${a} leads ${r.wins}-${r.losses}${ties} all-time.`
              : `${b} leads ${r.losses}-${r.wins}${ties} all-time.`;
      const post = h.postseason.games ? ` Postseason: ${a} ${recordText(h.postseason)}.` : "";
      const last = h.games[h.games.length - 1];
      const lastText = !last
        ? ""
        : last.result === "T"
          ? ` Last meeting: a tie, Week ${last.week} of ${last.year}.`
          : ` Last meeting: ${last.result === "W" ? a : b} won ${formatPoints(Math.max(last.pf, last.pa))} to ${formatPoints(Math.min(last.pf, last.pa))}, Week ${last.week} of ${last.year}.`;
      pairs.push({
        tab: "rivalries",
        anchor: `${slug(a)}-vs-${slug(b)}`,
        kicker,
        title: `${a} vs. ${b}`,
        description: `${series}${post}${lastText}`,
      });
    }
  return [
    {
      tab: "rivalries",
      anchor: "this-week",
      kicker,
      title: "This week's history",
      description: "The all-time series behind every game this week.",
    },
    {
      tab: "rivalries",
      anchor: "best-rivalries",
      kicker,
      title: "The league's rivalries",
      description: "The most played, closest, most lopsided and highest-scoring series since 2022.",
    },
    {
      tab: "rivalries",
      anchor: "grid",
      kicker,
      title: "All-time head-to-head grid",
      description: "Every manager's record against every other manager since 2022.",
    },
    ...pairs,
  ];
}

function cardItems(): ShareItem[] {
  return [
    {
      tab: "cards",
      anchor: "cards",
      kicker: "Trading Cards",
      title: `${SEASON} Trading Cards`,
      description: `The complete ${SEASON} set, numbered by current seed. The 1 seed is Legendary and last place is a Bust.`,
    },
  ];
}

/** The finals intros, which play when their links open (LinkedIntroGate in src/components/finals/finals.tsx). */
function introItems(): ShareItem[] {
  return [
    {
      tab: "bracket",
      anchor: INTRO_ANCHOR.champ,
      kicker: "The Championship",
      title: "Matthew vs. Ethan: the Championship intro",
      emoji: "🏆",
      description: "One could never win. One could never finish. Two stories, one trophy. Tap to watch.",
      image: "/finals/share-championship.jpg",
    },
    {
      tab: "bracket",
      anchor: INTRO_ANCHOR.toilet,
      kicker: "The Toilet Bowl",
      title: "Chris vs. Andrew: the Toilet Bowl intro",
      emoji: "🚽",
      description: "Two men. One toilet. The loser chugs a beer and runs the 40. Tap to watch.",
      image: "/finals/share-toilet-bowl.jpg",
    },
  ];
}

let cache: ShareItem[] | null = null;

/** Every item with a share page. Sports book bets aren't here: they live on the server, not in the site's files. */
export function shareItems(): ShareItem[] {
  cache ??= [
    ...newsItems(),
    ...standingsItems(),
    ...historyItems(),
    ...reportItems(),
    ...tradeItems(),
    ...waiverItems(),
    ...managerItems(),
    ...rivalryItems(),
    ...cardItems(),
    ...introItems(),
  ];
  return cache;
}

export function findShareItem(tab: string, anchor: string): ShareItem | undefined {
  return shareItems().find((i) => i.tab === tab && i.anchor === anchor);
}
