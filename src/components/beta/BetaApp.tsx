"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode, type TouchEvent } from "react";
import dynamic from "next/dynamic";
import Alert from "@mui/material/Alert";
import AppBar from "@mui/material/AppBar";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ScoreboardIcon from "@mui/icons-material/Scoreboard";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LeaderboardIcon from "@mui/icons-material/Leaderboard";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import SportsFootballIcon from "@mui/icons-material/SportsFootball";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import NewspaperIcon from "@mui/icons-material/Newspaper";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import AccountMenu from "@/components/AccountMenu";
import NotificationPrompt from "@/components/NotificationPrompt";
import ActionLog from "./ActionLog";
import Announcements from "./Announcements";
import RecapReactions from "./RecapReactions";
import ReleaseNotesProvider, { ReleaseNotesPage, ReleaseNotesPopUp } from "./ReleaseNotes";
import { useKeyboard } from "./useKeyboard";
import { clearAt, waitingOn } from "@/lib/beta/engine";
import { useAuth } from "@/components/AuthProvider";
import BottomNav from "@/components/BottomNav";
import Notices from "./Notices";
import ColorwayPicker, { ColorwayStatusBar } from "@/components/ColorwayPicker";
import FootballIcon from "@/components/FootballIcon";
import { teamLogo, useTeam } from "@/lib/colorways/teamStore";
import LeagueName from "@/components/LeagueName";
import { parseHash, splitArrival, splitTouchdown } from "@/lib/permalink";
import { arriveFromNote } from "./ArrivalFx";
import { BLUNDERS, type Blunder } from "@/lib/live/play";
import SitePage from "./SitePage";
import LeagueHub, { type HubTile } from "./LeagueHub";
import { reactionLine } from "@/lib/beta/chat";
import Inbox from "./Inbox";
import BetaProvider, { useBeta } from "./BetaContext";
import BetaChat from "./Chat";
import { weekName } from "@/lib/beta/rules";
import { BetaActivity, BetaRules, BetaStandings } from "./LeaguePanel";
import LeagueSource from "./LeagueSource";
import { SecondWelcome } from "./Second";
import { celebrate } from "./LivePlay";
import MatchupProvider, { BetaMatchups, BetaSchedule, useOpenMatchup } from "./Matchups";
import MarketPanels from "./MarketPanels";
import PlayerCardProvider from "./PlayerCard";
import { BetaBrackets, BetaPower } from "./Postseason";
import TeamPanel from "./TeamPanel";
import TradesPanel from "./TradesPanel";

// The league site's own pages and the commissioner's tools load when they're first opened, not with the
// app: they carry every weekly write-up and all the league's history, which My Team and Matchups don't need.
const loading = () => <LinearProgress sx={{ my: 2 }} />;
const News = dynamic(() => import("@/components/News"), { loading });
const WeeklyReport = dynamic(() => import("@/components/WeeklyReport"), { loading });
const Trades = dynamic(() => import("@/components/Trades"), { loading });
const Waivers = dynamic(() => import("@/components/Waivers"), { loading });
const Superlatives = dynamic(() => import("@/components/Superlatives"), { loading });
const SportsBook = dynamic(() => import("@/components/SportsBook"), { loading });
const Managers = dynamic(() => import("@/components/Managers"), { loading });
const Rivalries = dynamic(() => import("@/components/Rivalries"), { loading });
const TradingCards = dynamic(() => import("@/components/TradingCards"), { loading });
const PreviousSeasons = dynamic(() => import("@/components/PreviousSeasons"), { loading });
const HistoryCorner = dynamic(() => import("@/components/HistoryCorner"), { loading });
const SuggestionBox = dynamic(() => import("@/components/SuggestionBox"), { loading });
const Commissioner = dynamic(() => import("@/components/Commissioner"), { loading });
const CommissionerPanel = dynamic(() => import("./CommissionerPanel"), { loading });
const ScheduleSwap = dynamic(() => import("./ScheduleSwap"), { loading });

// Five sections, the same on a desktop (tabs along the top) and a phone (the bottom bar, no More).
// A section's own pages sit in a strip of chips under the header; phones swipe between them.
// League is a page of tiles for everything visited now and then (LeagueHub).
const TITLES = {
  team: ["My Team", "Set your lineup, add or drop players, or look at any team in the league."],
  players: ["Players", "Free agents join your team right away. Anyone on waivers takes a claim."],
  waivers: [
    "Waivers",
    "The highest FAAB bid wins, with a rolling priority list for ties. Players whose teams have played clear Tuesday night (11:59 PM Mountain); a dropped player always gets at least 2 days.",
  ],
  trades: [
    "Trades",
    "Players, draft picks and FAAB can all be traded. Once a trade is accepted, the commissioner has a set time to veto it before it goes through.",
  ],
  matchups: [
    "Matchups",
    "Each week's games, Week 1 through 17, scored live with the league's own scoring. Open any game to see both lineups.",
  ],
  schedule: ["Schedule", "The whole season for every team: who they play each week and how it went."],
  standings: [
    "Standings",
    "Records, the Most Points race, and the power rankings: every team ranked by record and how it is scoring.",
  ],
  bracket: ["Playoffs & Toilet Bowl", "The postseason brackets, filled in as the games are played."],
  activity: [
    "Transactions",
    "Every add, drop, settled waiver (with everyone's bids), trade and lineup change in the beta. Claims stay private until they settle.",
  ],
  swap: [
    "Schedule Swap",
    "What every team's record would have been with anyone else's schedule: their own scores each week, against the other team's opponents.",
  ],
  rules: ["League Rules", "The beta follows the league's own settings."],
  actions: [
    "Action Log",
    "Every lineup change, waiver claim, bid, trade and side bet of yours, your final scores, and logins to your account, each with its time. It's the permanent record for settling league disputes.",
  ],
  releases: ["Release Notes", "What's new on the league site and the beta, newest first."],
  commissioner: ["Commissioner", "Run the beta: waivers, weeks, points and settings."],
  league: ["League", "Everything else in the league: the clubhouse pages and the league office."],
  chat: [
    "League Chat",
    "Talk to the league. Hit React on a trade, a pickup or anyone's lineup in a matchup and it shows up here.",
  ],
} as const;

// The league site (/) is this same app showing the Yahoo league, read-only (see LeagueSource). These are the
// pages that read differently there.
const LEAGUE_TITLES: Partial<Record<TabId, readonly [string, string]>> = {
  team: ["My Team", "Your lineup with live points, or anyone else's in the league."],
  players: ["Players", "Every NFL player's stats and projections, and whose team he's on. Adds are made on Yahoo."],
  waivers: ["Waivers", "Everyone's FAAB. Claims are made on Yahoo; every pickup and drop is on Transactions."],
  trades: ["Trades", "The season's trades. New ones are made on Yahoo."],
  matchups: [
    "Matchups",
    "Each week's games, Week 1 through 17. Live points come from ESPN; Yahoo's scores are final. Open any game to see both lineups.",
  ],
  activity: ["Transactions", "The season's trades, pickups and drops on Yahoo."],
  rules: ["League Rules", "The league's settings on Yahoo, plus the house rules."],
  commissioner: ["Commissioner", ""],
};
// Second Season (/ss.html) is this same app too, over its own league. These read differently there.
const SECOND_TITLES: Partial<Record<TabId, readonly [string, string]>> = {
  team: ["My Team", "Your 7 players for the NFL playoffs, or look at any team in the league."],
  waivers: [
    "Waivers",
    "The highest FAAB bid wins, with a rolling priority list for ties. A dropped player gets at least 2 days; players whose teams have played clear Tuesday night (11:59 PM Mountain).",
  ],
  trades: ["Trades", "Players and FAAB can be traded. A trade goes through as soon as it's accepted."],
  matchups: [
    "Matchups",
    "Each round's games, Wild Card through the Super Bowl, scored live. Win or your team goes to waivers.",
  ],
  schedule: ["Schedule", "All four rounds for every team."],
  standings: ["Standings", "Who's still in, and how far everyone else got."],
  bracket: ["Bracket", "All 12 managers, drawn at random. Lose and your whole team goes to waivers."],
  activity: [
    "Transactions",
    "Every add, drop, settled waiver (with everyone's bids) and trade in Second Season. Claims stay private until they settle.",
  ],
  rules: ["Rules", "How Second Season works."],
  releases: ["Release Notes", "What's new in Second Season, newest first."],
  commissioner: ["Commissioner", "Run Second Season: rosters, waivers, points and settings."],
};
/** Pages about you (or that change nothing without you), which ask a visitor to log in. */
const NEEDS_LOGIN: readonly TabId[] = ["team", "players", "waivers", "trades", "chat", "actions", "commissioner"];

// The league site's own pages (src/components), shown here as they are there. They read the same files
// in src/content, so the weekly update (WEEKLY_UPDATE.md) fills in both sites at once. Each brings its
// own title and layout. Ids match the league site's, so its "#tab/item" links work here too, except the
// two whose names the beta already uses for its own Trades and Waivers (see tabFromHash).
const SITE_PAGES = {
  news: ["News", <News key="news" />],
  report: ["Weekly Report", <WeeklyReport key="report" />],
  tradetracker: ["Track Trades", <Trades key="tradetracker" />],
  waiverwire: ["Waiver Wire", <Waivers key="waiverwire" />],
  superlatives: ["Superlatives", <Superlatives key="superlatives" />],
  sportsbook: ["SportsBook", <SportsBook key="sportsbook" />],
  managers: ["Managers", <Managers key="managers" />],
  rivalries: ["Rivalries", <Rivalries key="rivalries" />],
  cards: ["Trading Cards", <TradingCards key="cards" />],
  seasons: ["Previous Seasons", <PreviousSeasons key="seasons" />],
  history: ["History Corner", <HistoryCorner key="history" />],
  suggestions: ["Suggestion Box", <SuggestionBox key="suggestions" />],
} as const;
type SitePageId = keyof typeof SITE_PAGES;
type TabId = keyof typeof TITLES | SitePageId;
const isSitePage = (id: TabId): id is SitePageId => id in SITE_PAGES;
const isTab = (id: string): id is TabId => id in TITLES || id in SITE_PAGES;

/**
 * The tab a URL hash opens. The league site's Trades and Waivers pages link their items as
 * "#trades/<item>" and "#waivers/<item>"; here those are Track Trades and Waiver Wire,
 * while a bare "#trades" or "#waivers" is still the beta's own.
 */
function tabFromHash(hash: string): { tab: TabId; anchor: string | null } | null {
  const { tab, anchor } = parseHash(hash);
  if (!tab) return null;
  // The league site's old page names, for links shared before it took the beta's look (Dec 2026).
  if (tab === "playoffs" || tab === "toiletbowl")
    return anchor === "points-race" || anchor === "standings"
      ? { tab: "standings", anchor }
      : { tab: "bracket", anchor: null };
  // One of the beta's own trades, from the bell.
  if (anchor?.startsWith("offer-") && tab === "trades") return { tab: "trades", anchor };
  if (anchor && tab === "trades") return { tab: "tradetracker", anchor };
  if (anchor && tab === "waivers") return { tab: "waiverwire", anchor };
  if (tab === "transactions") return { tab: "activity", anchor: null };
  // Power Rankings moved onto the Standings page.
  if (tab === "power") return { tab: "standings", anchor: "power-rankings" };
  return isTab(tab) ? { tab, anchor } : null;
}

/** Whether this note's link is new here: a reload doesn't play its moment again. */
function firstTime(): boolean {
  try {
    if (sessionStorage.getItem("ff-td") === window.location.hash) return false;
    sessionStorage.setItem("ff-td", window.location.hash);
  } catch {
    // No storage (a private window): a reload plays it again.
  }
  return true;
}

/** Plays the touchdown a notification was about, but not again when the page is only reloaded. */
function playOnce({ scorer, points }: { scorer: string; points: number }, blunder?: { what: Blunder; count: number }) {
  if (firstTime()) celebrate(scorer, points, blunder);
}

/** "isaiah-vs-daniel" as its two names, or null; "isaiah-vs-daniel/w15" is that week's (a week-end note's link). */
const matchupOf = (anchor: string): { names: [string, string]; week: number | null } | null => {
  const m = /^([a-z]+)-vs-([a-z]+)(?:\/w(\d+))?$/.exec(anchor);
  return m && { names: [m[1], m[2]], week: m[3] ? Number(m[3]) : null };
};

/** `start`: the page its button opens to, when it isn't the first. */
type NavItem = { id: string; label: string; tabs: readonly TabId[]; start?: TabId };

// The League page's tiles, in order. Commissioner shows for the commissioner only.
const CLUBHOUSE: readonly HubTile[] = [
  { id: "chat", label: "League Chat", blurb: "Talk trash, react to moves" },
  { id: "sportsbook", label: "SportsBook", blurb: "Side bets, paid in FAAB" },
  { id: "managers", label: "Managers", blurb: "Every career since 2022" },
  { id: "rivalries", label: "Rivalries", blurb: "Who owns who" },
  { id: "swap", label: "Schedule Swap", blurb: "Your record with their schedule" },
  { id: "cards", label: "Trading Cards", blurb: "The 2026 set" },
  { id: "seasons", label: "Previous Seasons", blurb: "Recaps and every lineup" },
  { id: "history", label: "History Corner", blurb: "Every season, best and worst" },
  { id: "suggestions", label: "Suggestion Box", blurb: "Straight to the commissioner" },
];
// Second Season is a knockout with no season schedule to swap.
const SECOND_CLUBHOUSE: readonly HubTile[] = CLUBHOUSE.filter((t) => t.id !== "swap");
// Transactions (every move) is under Players now, with Waivers and Trades.
const RELEASES_TILE: HubTile = { id: "releases", label: "Release Notes", blurb: "What's new in the app" };
const OFFICE: readonly HubTile[] = [
  { id: "rules", label: "League Rules", blurb: "The league's settings" },
  { id: "actions", label: "Action Log", blurb: "Every move you've made" },
  RELEASES_TILE,
];
// The league site's moves are made on Yahoo, so there's no log of them.
const LEAGUE_OFFICE: readonly HubTile[] = OFFICE.filter((t) => t.id !== "actions");
const SECOND_OFFICE: readonly HubTile[] = OFFICE.map((t) =>
  t.id === "rules" ? { id: "rules", label: "Rules", blurb: "How it works" } : t,
);
const LEAGUE_COMMISH_TILE: HubTile = { id: "commissioner", label: "Commissioner", blurb: "Usage and password resets" };
const COMMISH_TILE: HubTile = { id: "commissioner", label: "Commissioner", blurb: "Run the beta" };

/** `playoffs`: this week's games are playoff games, so Matchups opens on the Playoffs page (not Second Season's). */
const sectionsFor = (commish: boolean, second: boolean, playoffs = false): readonly NavItem[] => [
  { id: "team", label: "My Team", tabs: ["team"] },
  // Every move you can make (adds, waiver claims and trades), and every one that's been made.
  { id: "players", label: "Players", tabs: ["players", "waivers", "trades", "activity"] },
  {
    id: "matchups",
    label: "Matchups",
    tabs: second ? ["matchups", "bracket", "schedule", "standings"] : ["matchups", "schedule", "standings", "bracket"],
    ...(playoffs && !second ? { start: "bracket" as const } : {}),
  },
  // The league site's writing: the stories, the weekly report, and the write-ups on Yahoo's trades and pickups.
  { id: "news", label: "News", tabs: ["news", "report", "tradetracker", "waiverwire", "superlatives"] },
  {
    id: "league",
    label: "League",
    tabs: [
      "league",
      ...[...(second ? SECOND_CLUBHOUSE : CLUBHOUSE), ...OFFICE, ...(commish ? [COMMISH_TILE] : [])].map(
        (t) => t.id as TabId,
      ),
    ],
  },
];
const COMMISH_NAV: NavItem = { id: "commissioner", label: "Commissioner", tabs: ["commissioner"] };
// The Commissioner page, for the commissioner only. Set this to false to hide it: the beta runs without
// it (weeks close and advance on their own from live scores, and waivers settle on their own when their time is
// up). It always shows before the beta has been started, since starting it is the only thing to do then.
const COMMISSIONER_TAB = true;

const ICONS: Record<string, ReactNode> = {
  team: <SportsFootballIcon />,
  players: <PersonSearchIcon />,
  matchups: <ScoreboardIcon />,
  news: <NewspaperIcon />,
  league: <LeaderboardIcon />,
  commissioner: <AdminPanelSettingsIcon />,
};

/** Short names for the strip of chips, where the page titles run long. */
const CHIP_LABELS: Partial<Record<TabId, string>> = { bracket: "Playoffs", report: "Weekly Report" };

const labelOf = (id: TabId) => (isSitePage(id) ? SITE_PAGES[id][0] : id === "team" ? "My Team" : TITLES[id][0]);

function inHorizontalScroller(target: EventTarget | null, stop: Element | null): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== stop; el = el.parentElement) {
    const overflowX = getComputedStyle(el).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}

/** What's happening behind the League page's tiles: the chat's newest message, the newest move, trades to review. */
function useHubLive(): Partial<Record<string, string>> {
  const { state, chat, league, commissioner } = useBeta();
  const last = chat[chat.length - 1];
  const move = league ? undefined : state?.log.find((l) => !l.undone && l.kind !== "lineup" && l.kind !== "score");
  const inReview = commissioner && !league ? (state?.trades.filter((t) => t.status === "review").length ?? 0) : 0;
  return {
    chat: last
      ? `${last.manager}: ${last.text || (last.target ? reactionLine(last.manager, last.reaction, last.target.label).replace(`${last.manager} `, "") : last.bet ? "put up a side bet" : "")}`
      : undefined,
    activity: move?.text,
    commissioner: inReview ? `${inReview} trade${inReview === 1 ? "" : "s"} in review` : undefined,
  };
}

function Panel({
  tab,
  landing,
  showAbout,
  onOpen,
}: {
  tab: TabId;
  landing: boolean;
  showAbout: boolean;
  onOpen: (id: TabId) => void;
}) {
  const { state, commissioner, unreadChat, league, second } = useBeta();
  const hubLive = useHubLive();
  if (isSitePage(tab)) return <SitePage showAbout={showAbout}>{SITE_PAGES[tab][1]}</SitePage>;
  if (tab === "commissioner")
    return league ? (
      <SitePage showAbout={showAbout}>
        <Commissioner />
      </SitePage>
    ) : (
      <CommissionerPanel />
    );
  if (tab === "league") {
    const base = league ? LEAGUE_OFFICE : second ? SECOND_OFFICE : OFFICE;
    const office =
      commissioner && COMMISSIONER_TAB
        ? [
            ...base,
            league ? LEAGUE_COMMISH_TILE : second ? { ...COMMISH_TILE, blurb: "Run Second Season" } : COMMISH_TILE,
          ]
        : base;
    return (
      <LeagueHub
        groups={[
          { title: "Clubhouse", tiles: second ? SECOND_CLUBHOUSE : CLUBHOUSE },
          { title: "League office", tiles: office },
        ]}
        onOpen={(id) => onOpen(id as TabId)}
        badges={{ chat: unreadChat }}
        live={hubLive}
      />
    );
  }
  if (tab === "releases") return <ReleaseNotesPage />;
  if (!state) return null;
  switch (tab) {
    case "actions":
      return <ActionLog />;
    case "team":
      return <TeamPanel />;
    case "players":
    case "waivers":
      return <MarketPanels mode={tab} />;
    case "trades":
      return <TradesPanel />;
    case "matchups":
      return <BetaMatchups landing={landing} />;
    case "schedule":
      return <BetaSchedule />;
    case "standings":
      return (
        <>
          <BetaStandings state={state} />
          {!second && (
            <Box id="power-rankings" sx={{ mt: { xs: 2, sm: 3 }, scrollMarginTop: 140 }}>
              <BetaPower state={state} />
            </Box>
          )}
        </>
      );
    case "bracket":
      return <BetaBrackets state={state} />;
    case "activity":
      return <BetaActivity state={state} />;
    case "rules":
      return <BetaRules />;
    case "swap":
      return <ScheduleSwap />;
    case "chat":
      return <BetaChat />;
  }
}

function Body({ header }: { header?: ReactNode }) {
  const { league, second, me, commissioner, state, loaded, error, clearError, busy, unreadChat } = useBeta();
  const { ready, openLogin } = useAuth();
  const openMatchup = useOpenMatchup();
  // The beta opens on My Team; the league site on this week's matchups, with your own game open on top.
  const home: TabId = league ? "matchups" : "team";
  // Still on the page the site opened on: nothing tapped yet, and no link to somewhere else.
  const [landing, setLanding] = useState(true);
  const [chosen, setTab] = useState<TabId | null>(null);
  const tab = chosen ?? home;
  // The page last open in each section, so its button goes back there.
  const lastIn = useRef<Record<string, TabId>>({});
  const swipe = useRef<{ x: number; y: number; t: number; ignore: boolean } | null>(null);
  const [slide, setSlide] = useState<{ dir: 1 | -1; n: number; tab: TabId } | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  // Item to scroll to from a "#tab/item" link; `n` bumps so the same link scrolls again.
  const [target, setTarget] = useState<{ anchor: string; n: number } | null>(null);
  // A game to open from a link: two managers, in lower case.
  const [linked, setLinked] = useState<{ names: [string, string]; week: number | null; n: number } | null>(null);

  // Before the commissioner starts the beta, the only thing to open is the start button.
  const playoffs = !!state?.matchups[String(state.week)]?.some((g) => g[2]);
  const nav = state
    ? sectionsFor(commissioner && COMMISSIONER_TAB, second, playoffs)
    : commissioner
      ? [COMMISH_NAV]
      : [];
  // A #commissioner link while the tab is off lands on My Team.
  const current: TabId = !state
    ? "commissioner"
    : tab === "commissioner" && !COMMISSIONER_TAB
      ? "team"
      : tab === "actions" && league
        ? "league"
        : tab;
  const navOf = (id: TabId) => nav.find((n) => n.tabs.includes(id));
  const section = navOf(current);
  // The strip of chips: a section's pages, or on a League page the way back to the tiles.
  const chips: readonly TabId[] =
    !section || section.tabs.length < 2
      ? []
      : section.id === "league"
        ? current === "league"
          ? []
          : ["league", current]
        : section.tabs;
  // Phones swipe through every page in bar order, section to section. League's pages are separate
  // things, so League counts as its tiles page only, and a page opened from it swipes back to the tiles.
  const order: readonly TabId[] = nav.flatMap((n) => (n.id === "league" ? ["league" as TabId] : n.tabs));

  useEffect(() => {
    const sync = () => {
      const found = tabFromHash(window.location.hash);
      if (!found) return;
      setTab(found.tab);
      const split = splitTouchdown(found.anchor);
      const { touchdown, blunder } = split;
      // Players joining his roster (a waiver claim's or trade's note): they arrive on their rows.
      const { anchor, arrival } = splitArrival(split.anchor);
      if (arrival && firstTime()) arriveFromNote(arrival.kind, arrival.keys);
      if (found.tab !== "matchups" || anchor) setLanding(false);
      if (touchdown) playOnce(touchdown);
      if (blunder)
        playOnce(
          { scorer: blunder.scorer, points: BLUNDERS.find((x) => x.what === blunder.what)?.points ?? -1 },
          { what: blunder.what, count: blunder.n },
        );
      // The league site's old links to one matchup: "#matchups/isaiah-vs-daniel".
      const game = found.tab === "matchups" && anchor ? matchupOf(anchor) : null;
      if (game) {
        setLinked((g) => ({ ...game, n: (g?.n ?? 0) + 1 }));
        return;
      }
      if (anchor) setTarget((t) => ({ anchor, n: (t?.n ?? 0) + 1 }));
    };
    sync();
    // A link to another page opens it at the top, like the tabs do (a link to a spot on a page scrolls there instead).
    const onHash = () => {
      if (window.location.hash.startsWith("#inbox")) return; // the bell opens itself (Inbox.tsx)
      sync();
      if (!tabFromHash(window.location.hash)?.anchor) window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const openedGame = useRef(0);
  const stickyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!state || !linked || openedGame.current === linked.n) return;
    openedGame.current = linked.n;
    const [a, b] = linked.names.map((x) => Object.keys(state.teams).find((m) => m.toLowerCase() === x));
    if (a && b) openMatchup(linked.week ?? state.week, a, b);
  }, [state, linked, openMatchup]);

  useEffect(() => {
    // Runs after the tab has rendered (nothing renders until the login check is done). A League or News
    // page loads its code when first opened, so on a fresh link the item may not be there yet: look
    // again every 100 ms for up to 5 seconds.
    if (!target) return;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      const el = document.getElementById(target.anchor);
      if (el) {
        // Just below the sticky header, whatever its height (it grows with the strip of chips).
        const head = stickyRef.current?.getBoundingClientRect().bottom;
        if (head) el.style.scrollMarginTop = `${Math.round(head) + 12}px`;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (++tries < 50) timer = setTimeout(go, 100);
    };
    go();
    return () => clearTimeout(timer);
  }, [target, current, loaded, ready]);

  // Keep the open page's chip in view when the strip scrolls sideways (News has five).
  useEffect(() => {
    document
      .querySelector('[role="tablist"] [aria-selected="true"].MuiChip-root')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [current, ready, loaded, state]);

  function select(next: TabId) {
    const sec = navOf(next);
    if (sec) lastIn.current[sec.id] = next;
    setTab(next);
    setLanding(false);
    setShowAbout(false);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}${next === home ? "" : `#${next}`}`,
    );
  }

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    const phone = window.matchMedia("(max-width: 599.95px)").matches;
    swipe.current = {
      x: t.clientX,
      y: t.clientY,
      t: e.timeStamp,
      ignore: !phone || e.touches.length > 1 || inHorizontalScroller(e.target, e.currentTarget),
    };
  }

  function onTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || start.ignore) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || e.timeStamp - start.t > 700) return;
    const i = order.indexOf(current);
    const next = i >= 0 ? order[i + (dx < 0 ? 1 : -1)] : section?.id === "league" && dx > 0 ? "league" : undefined;
    if (!next) return;
    setSlide((s) => ({ dir: dx < 0 ? 1 : -1, n: (s?.n ?? 0) + 1, tab: next }));
    select(next);
    window.scrollTo({ top: 0 });
  }

  const sitePage = isSitePage(current);
  const [title, plain] = sitePage
    ? [SITE_PAGES[current][0], ""]
    : (league && LEAGUE_TITLES[current]) || (second && SECOND_TITLES[current]) || TITLES[current];
  // Second Season's opening waivers: nobody is a free agent yet.
  const description =
    current === "players" && state?.weekly?.all
      ? `Every NFL player is on waivers until ${clearAt(state.weekly.until)}. Adding anyone puts in a claim.`
      : plain;
  // Red counts: trades waiting on your answer on the Trades page's button. They add up in the header's
  // inbox, not on the Players section. Unread chat shows on League too, unless the chat is what's open.
  const tradesWaiting = state && me ? state.trades.filter((t) => waitingOn(t).includes(me)).length : 0;
  const unreadShown = current === "chat" ? 0 : unreadChat;
  const badges: Partial<Record<TabId, number>> = { trades: tradesWaiting, chat: unreadShown };
  const sectionBadges: Partial<Record<TabId, number>> = { chat: unreadShown };
  const badgeOf = (n: NavItem) => n.tabs.reduce((sum, id) => sum + (sectionBadges[id] ?? 0), 0);
  // Who gets the pages: logged-in managers, and on the league site anyone.
  const signedIn = ready && loaded && (!!me || !!league);
  const needsLogin = !me && (!league || NEEDS_LOGIN.includes(current));

  /** A section's button: back to the page last open there, or to its first page if you're already in it. */
  function openSection(id: string) {
    const n = nav.find((x) => x.id === id);
    if (!n) return;
    const inIt = section?.id === id;
    const first = n.start ?? n.tabs[0];
    select(inIt ? first : (lastIn.current[id] ?? first));
  }

  return (
    <>
      <Box
        ref={stickyRef}
        data-sticky-header
        sx={{
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          bgcolor: "background.paper",
          // The brand color (the primary one is for buttons).
          borderBottomStyle: "solid",
          borderBottomWidth: { xs: 2, sm: 3 },
          borderBottomColor: "secondary.main",
        }}
      >
        {header}
        {signedIn && nav.length > 0 && (
          <Container
            maxWidth={false}
            sx={{ display: { xs: "none", sm: "block" }, borderTop: 1, borderColor: "divider" }}
          >
            <Tabs
              value={section?.id ?? false}
              onChange={(_, id: string) => openSection(id)}
              aria-label={league ? "League sections" : second ? "Second Season sections" : "Beta sections"}
              centered
              sx={{
                minHeight: 48,
                "& .MuiTab-root": { px: { md: 2.5 } },
              }}
            >
              {nav.map((n) => (
                <Tab
                  key={n.id}
                  value={n.id}
                  // A section's own button also opens its first page when you're already in it.
                  onClick={() => section?.id === n.id && openSection(n.id)}
                  label={
                    badgeOf(n) ? (
                      <Badge
                        badgeContent={badgeOf(n)}
                        color="error"
                        sx={{ "& .MuiBadge-badge": { right: -10, top: 2 } }}
                      >
                        {n.label}
                      </Badge>
                    ) : (
                      n.label
                    )
                  }
                  aria-label={badgeOf(n) ? `${n.label}, ${badgeOf(n)} waiting on you` : undefined}
                />
              ))}
            </Tabs>
          </Container>
        )}
        {signedIn && chips.length > 0 && (
          <Box
            role="tablist"
            aria-label={`${section?.label} pages`}
            sx={{
              display: "flex",
              gap: 0.75,
              px: 1.5,
              py: 1,
              overflowX: "auto",
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
              borderTop: 1,
              borderColor: "divider",
              justifyContent: { sm: "safe center" },
            }}
          >
            {chips.map((id) => {
              const back = id === "league" && current !== "league";
              const on = id === current;
              return (
                <Chip
                  key={id}
                  role="tab"
                  aria-selected={on}
                  icon={back ? <ArrowBackIcon /> : undefined}
                  // The red count sits inside the chip, so the strip's edge never cuts it off.
                  label={
                    <>
                      {second && id === "bracket" ? "Bracket" : (CHIP_LABELS[id] ?? labelOf(id))}
                      {(badges[id] ?? 0) > 0 && (
                        <Box
                          component="span"
                          sx={{
                            ml: 0.75,
                            px: 0.75,
                            minWidth: 18,
                            display: "inline-block",
                            textAlign: "center",
                            borderRadius: 9,
                            bgcolor: "error.main",
                            color: "error.contrastText",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            lineHeight: "18px",
                          }}
                        >
                          {badges[id]}
                        </Box>
                      )}
                    </>
                  }
                  aria-label={(badges[id] ?? 0) > 0 ? `${labelOf(id)}, ${badges[id]} waiting on you` : undefined}
                  color={on ? "primary" : "default"}
                  variant={on ? "filled" : "outlined"}
                  onClick={() => {
                    if (on) return;
                    select(id);
                    window.scrollTo({ top: 0 });
                  }}
                  sx={{ flexShrink: 0, fontWeight: on ? 700 : 500 }}
                />
              );
            })}
          </Box>
        )}
      </Box>
      <Box sx={{ height: { xs: 8, md: 16 } }} />

      <Box
        // The league site's page has its own <main> around the app (see LeagueSite).
        component={league ? "div" : "main"}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        sx={{
          overflowX: "clip",
          pb: { xs: 8, md: 12 },
          minHeight: "60vh",
          // The chat box is the last thing on the page, so it never floats up from the bottom of the screen.
          "&:has([data-chat-box])": { pb: 0 },
        }}
      >
        <Box
          component="section"
          id={sitePage ? undefined : current}
          key={slide?.tab === current ? `${current}-${slide.n}` : current}
          sx={
            slide?.tab === current
              ? {
                  "@keyframes ff-slide-next": {
                    from: { transform: "translateX(32px)", opacity: 0.4 },
                    to: { transform: "none", opacity: 1 },
                  },
                  "@keyframes ff-slide-prev": {
                    from: { transform: "translateX(-32px)", opacity: 0.4 },
                    to: { transform: "none", opacity: 1 },
                  },
                  animation: `${slide.dir === 1 ? "ff-slide-next" : "ff-slide-prev"} 220ms ease-out`,
                  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                }
              : undefined
          }
        >
          {/* The stat-heavy tabs use the whole screen on a desktop; reading tabs stay a comfortable width. */}
          <Container maxWidth={WIDE_TABS.includes(current) ? "xl" : "md"}>
            {/* Phones skip this banner to save room: the header's Beta chip says the same thing when tapped. */}
            {!league && (
              <Alert severity="info" icon={false} sx={{ display: { xs: "none", sm: "flex" }, mb: 3 }}>
                {second ? (
                  <>
                    <strong>Second Season.</strong> A 12-man guillotine bracket over the NFL playoffs. Nothing you do
                    here changes Yahoo, the league site or the beta.
                  </>
                ) : (
                  <>
                    <strong>Beta test.</strong> This is a separate trial of a Yahoo replacement. Nothing you do here
                    changes the lineups, waivers or trades on Yahoo or on the league site&apos;s other pages.
                  </>
                )}
              </Alert>
            )}

            {!ready || !loaded ? (
              <LinearProgress />
            ) : needsLogin ? (
              <Stack spacing={2} sx={{ alignItems: "flex-start", py: 2 }}>
                <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
                  {league
                    ? `Log in to see ${title}`
                    : second
                      ? "Log in to play Second Season"
                      : "Log in to try the beta"}
                </Typography>
                <Typography color="textSecondary">
                  {league
                    ? "It's for the league's managers. Everything else is open to anyone."
                    : "Use the same account as the rest of the league site."}
                </Typography>
                <Button variant="contained" onClick={openLogin}>
                  Log in
                </Button>
              </Stack>
            ) : !state && !commissioner ? (
              <Alert severity="warning">
                {second
                  ? "Second Season hasn't started yet. It opens after Week 17."
                  : "The beta hasn't been started yet. The commissioner has to start it first."}
              </Alert>
            ) : (
              <>
                {/* On a phone, My Team and Matchups drop the title (the bars name the tab and the week) to fit the lineup and every game. */}
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    mb: { xs: 0.5, sm: 1 },
                    display: { xs: current === "team" || current === "matchups" ? "none" : "flex", sm: "flex" },
                  }}
                >
                  <Stack direction="row" sx={{ alignItems: "center", minWidth: 0 }}>
                    <Typography
                      variant="h5"
                      component="h2"
                      sx={{ fontWeight: 700, fontSize: { xs: "1.15rem", sm: "1.5rem" } }}
                    >
                      {title}
                    </Typography>
                    {/* On a phone the tab's description waits behind this button, so the content starts higher. */}
                    <IconButton
                      size="small"
                      aria-label={showAbout ? "Hide what this tab is" : "What is this tab?"}
                      aria-expanded={showAbout}
                      onClick={() => setShowAbout((v) => !v)}
                      sx={{
                        display: { xs: current === "news" ? "none" : "inline-flex", sm: "none" },
                        ml: 0.25,
                        color: showAbout ? "primary.main" : "text.secondary",
                      }}
                    >
                      <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                    </IconButton>
                  </Stack>
                  {/* This week (or round), except on Release Notes, which isn't about any week. */}
                  {state && current !== "releases" && (
                    <Typography variant="body2" color="textSecondary">
                      {weekName(state, state.week)}
                    </Typography>
                  )}
                </Stack>
                {/* On a phone the blurb only shows when its ⓘ button is tapped (My Team has no title, so never).
                    A league site page brings its own blurb (see SitePage). */}
                {!sitePage && description && (
                  <Typography
                    color="textSecondary"
                    sx={{
                      mb: { xs: 1, sm: 3 },
                      fontSize: { xs: "0.8rem", sm: "1rem" },
                      display: { xs: showAbout && current !== "team" ? "block" : "none", sm: "block" },
                    }}
                  >
                    {description}
                  </Typography>
                )}
                {busy && <LinearProgress sx={{ mb: 1 }} />}
                <Announcements />
                <Notices notices={state?.notices} me={me} />
                {error && (
                  <Alert severity="error" onClose={clearError} sx={{ mb: 2 }}>
                    {error}
                  </Alert>
                )}
                <Panel tab={current} landing={landing} showAbout={showAbout} onOpen={select} />
              </>
            )}
          </Container>
        </Box>
      </Box>

      {second ? (
        <SecondWelcome>
          <ReleaseNotesPopUp>
            <NotificationPrompt />
          </ReleaseNotesPopUp>
        </SecondWelcome>
      ) : (
        <ReleaseNotesPopUp>
          <NotificationPrompt />
        </ReleaseNotesPopUp>
      )}
      <RecapReactions />

      {signedIn && nav.length > 0 && (
        <Box sx={{ display: { xs: "block", sm: "none" } }}>
          <BottomNav
            nav={nav}
            current={current}
            icons={ICONS}
            badges={badges}
            sectionBadges={sectionBadges}
            labelOf={(id) => labelOf(id as TabId)}
            onSection={(id) => {
              openSection(id);
              window.scrollTo({ top: 0 });
            }}
            onSelect={(id) => {
              select(id as TabId);
              window.scrollTo({ top: 0 });
            }}
          />
        </Box>
      )}
    </>
  );
}

const WIDE_TABS: TabId[] = ["team", "players", "schedule"];

function Header() {
  const { user } = useAuth();
  const { state, unreadChat, league, second } = useBeta();
  // With an NFL team's colors picked, its logo takes the football's place (the football again if it won't load).
  const team = useTeam();
  const [logoFailed, setLogoFailed] = useState<string | null>(null);
  return (
    <AppBar position="static" color="inherit" elevation={0}>
      <Container maxWidth="xl">
        {/* One line on phones too: once you're logged in, the account links fold into one menu button. */}
        <Toolbar
          disableGutters
          sx={{
            justifyContent: "space-between",
            gap: { xs: 1, sm: 1.5 },
            flexWrap: user ? "nowrap" : "wrap",
            rowGap: 0,
            py: { xs: 0.5, sm: 0 },
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0, flex: "1 1 11rem" }}>
            {/* The league's name goes to My Team, from anywhere. */}
            <Box
              component="a"
              href="#team"
              aria-label="Live Defined = Live Racist: My Team"
              onClick={(e: MouseEvent) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                // The page follows the address (Body); said again if it already says so.
                if (window.location.hash === "#team") window.dispatchEvent(new HashChangeEvent("hashchange"));
                else window.location.hash = "team";
                window.scrollTo({ top: 0 });
              }}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                minWidth: 0,
                color: "inherit",
                textDecoration: "none",
                borderRadius: 1,
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              {team && logoFailed !== team.id ? (
                <Box
                  component="img"
                  src={teamLogo(team.id)}
                  alt=""
                  onError={() => setLogoFailed(team.id)}
                  sx={{ width: 32, height: 32, my: -0.375, flexShrink: 0 }}
                />
              ) : (
                <FootballIcon size={26} sx={{ flexShrink: 0 }} />
              )}
              <Typography
                component="h1"
                sx={{
                  fontWeight: 700,
                  fontFamily: "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif",
                  fontSize: { xs: "0.95rem", sm: "1.2rem" },
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  lineHeight: 1.15,
                }}
              >
                <LeagueName />
              </Typography>
            </Box>
            {!league && (
              <Tooltip
                title={
                  second
                    ? "Second Season: the league's game over the NFL playoffs. Nothing you do here changes Yahoo, the league site or the beta."
                    : "Beta test: a separate trial of a Yahoo replacement. Nothing you do here changes Yahoo or the league site's other pages."
                }
                enterTouchDelay={0}
                leaveTouchDelay={5000}
              >
                <Chip label={second ? "SS Beta" : "Beta"} size="small" color="warning" sx={{ flexShrink: 0 }} />
              </Tooltip>
            )}
          </Stack>
          <Stack direction="row" spacing={{ xs: 0.75, sm: 3 }} sx={{ alignItems: "center", flexShrink: 0, ml: "auto" }}>
            {league ? (
              // Switch to the Yahoo-replacement beta. It's for logged-in managers only, so the button is too.
              user && (
                // Stacked on phones, where the league name already takes two lines and needs the width.
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: { xs: 0.375, sm: 1 } }}>
                  <SiteButton href="/beta.html" label="Beta" about="Try the Yahoo replacement beta" />
                  <SiteButton
                    href="/ss.html"
                    label="SS Beta"
                    about="Second Season beta: the league's game over the NFL playoffs"
                  />
                </Stack>
              )
            ) : (
              <Link
                href="/"
                underline="hover"
                color="textSecondary"
                variant="body2"
                aria-label="Back to the league site"
                sx={{ whiteSpace: "nowrap", display: { xs: user ? "none" : "inline", sm: "inline" } }}
              >
                ←
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  {" "}
                  League site
                </Box>
              </Link>
            )}
            {user && (state || league) && <Inbox />}
            {user && state && (
              <Tooltip title="League chat">
                <IconButton
                  aria-label={unreadChat ? `League chat, ${unreadChat} new` : "League chat"}
                  onClick={() => {
                    window.location.hash = "chat";
                  }}
                  size="small"
                >
                  <Badge badgeContent={unreadChat} color="error" max={99}>
                    <ChatBubbleOutlineIcon />
                  </Badge>
                </IconButton>
              </Tooltip>
            )}
            <AccountMenu compact links={league ? [] : [{ label: "← League site", href: "/" }]} />
            {/* Managers pick colors in Edit profile; the button is for visitors who aren't logged in. */}
            {!user && <ColorwayPicker />}
            <ColorwayStatusBar />
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}

/** The league site's switches to the beta and to Second Season. */
function SiteButton({ href, label, about }: { href: string; label: string; about: string }) {
  return (
    <Button
      href={href}
      size="small"
      variant="outlined"
      color="inherit"
      aria-label={about}
      sx={{
        whiteSpace: "nowrap",
        minWidth: 0,
        // Tight on phones, where the title, greeting and buttons share one row.
        px: { xs: 0.75, sm: 1.25 },
        py: { xs: 0, sm: 0.25 },
        fontSize: { xs: "0.7rem", sm: "0.8125rem" },
        lineHeight: { xs: 1.6, sm: 1.75 },
      }}
    >
      {label}
    </Button>
  );
}

/**
 * The beta (/beta.html), with `league` the league site (/): the same pages over the real Yahoo league, or with
 * `second` Second Season (/ss.html): the same pages over its own league.
 */
export default function BetaApp({ league = false, second = false }: { league?: boolean; second?: boolean }) {
  useKeyboard();
  const pages = (
    <ReleaseNotesProvider>
      <PlayerCardProvider>
        <MatchupProvider>
          <Body header={<Header />} />
        </MatchupProvider>
      </PlayerCardProvider>
    </ReleaseNotesProvider>
  );
  return league ? <LeagueSource>{pages}</LeagueSource> : <BetaProvider second={second}>{pages}</BetaProvider>;
}
