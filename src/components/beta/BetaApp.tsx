"use client";

import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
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
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Toolbar from "@mui/material/Toolbar";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import LeaderboardIcon from "@mui/icons-material/Leaderboard";
import PersonSearchIcon from "@mui/icons-material/PersonSearch";
import SportsFootballIcon from "@mui/icons-material/SportsFootball";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import NewspaperIcon from "@mui/icons-material/Newspaper";
import GroupsIcon from "@mui/icons-material/Groups";
import AccountMenu from "@/components/AccountMenu";
import { waitingOn } from "@/lib/beta/engine";
import { useAuth } from "@/components/AuthProvider";
import BottomNav from "@/components/BottomNav";
import ColorModeToggle from "@/components/ColorModeToggle";
import FootballIcon from "@/components/FootballIcon";
import News from "@/components/News";
import WeeklyReport from "@/components/WeeklyReport";
import Trades from "@/components/Trades";
import Waivers from "@/components/Waivers";
import Superlatives from "@/components/Superlatives";
import SportsBook from "@/components/SportsBook";
import Managers from "@/components/Managers";
import Rivalries from "@/components/Rivalries";
import TradingCards from "@/components/TradingCards";
import HistoryCorner from "@/components/HistoryCorner";
import SuggestionBox from "@/components/SuggestionBox";
import { parseHash } from "@/lib/permalink";
import BetaProvider, { useBeta } from "./BetaContext";
import CommissionerPanel from "./CommissionerPanel";
import { BetaActivity, BetaRules, BetaStandings } from "./LeaguePanel";
import MatchupProvider, { BetaMatchups, BetaSchedule } from "./Matchups";
import MarketPanels from "./MarketPanels";
import PlayerCardProvider from "./PlayerCard";
import { BetaBrackets, BetaPower } from "./Postseason";
import TeamPanel from "./TeamPanel";
import TradesPanel from "./TradesPanel";

// Same layout as the league site: header and section tabs stick to the top
// (groups open a dropdown), phones get the bottom bar and swipe between sections.
const TITLES = {
  team: ["My Team", "Set your lineup, add or drop players, or look at any team in the league."],
  players: ["Players", "Free agents join your team right away. Anyone on waivers takes a claim."],
  waivers: [
    "Waivers",
    "FAAB waivers with a rolling priority list as the tiebreak. Dropped players clear after 2 days; the highest bid wins and the winner moves to the back of the list.",
  ],
  trades: ["Trades", "Players, draft picks and FAAB can all be traded. Accepted trades wait out the commissioner's reject window."],
  matchups: ["Matchups", "Each week's games, Week 1 through 17, scored live with the league's own scoring. Open any game to see both lineups."],
  schedule: ["Schedule", "The whole season for every team: who they play each week and how it went."],
  standings: ["Standings", "Records and the Most Points race."],
  power: ["Power Rankings", "Every team ranked by record and how it is scoring."],
  bracket: ["Playoffs & Toilet Bowl", "The postseason brackets, filled in as the games are played."],
  activity: ["Activity", "Every add, drop, claim, trade and lineup change in the beta."],
  rules: ["League Rules", "The beta follows the league's own settings."],
  commissioner: ["Commissioner", "Run the beta: waivers, weeks, points and settings."],
} as const;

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
  if (anchor && tab === "trades") return { tab: "tradetracker", anchor };
  if (anchor && tab === "waivers") return { tab: "waiverwire", anchor };
  return isTab(tab) ? { tab, anchor } : null;
}

type NavItem = { id: string; label: string; tabs: readonly TabId[] };
const NAV_BASE: readonly NavItem[] = [
  { id: "team", label: "My Team", tabs: ["team"] },
  { id: "players", label: "Players", tabs: ["players"] },
  { id: "transactions", label: "Transactions", tabs: ["waivers", "trades"] },
  { id: "league", label: "League", tabs: ["matchups", "schedule", "standings", "power", "bracket", "activity", "rules"] },
  // The league site's writing: the stories, the weekly report, and the write-ups on Yahoo's trades and pickups.
  { id: "news-group", label: "News", tabs: ["news", "report", "tradetracker", "waiverwire", "superlatives"] },
  // The rest of the league site: bets, the managers, rivalries, cards and history.
  { id: "clubhouse", label: "Clubhouse", tabs: ["sportsbook", "managers", "rivalries", "cards", "history", "suggestions"] },
];
const COMMISH_NAV: NavItem = { id: "commissioner", label: "Commissioner", tabs: ["commissioner"] };
// The Commissioner tab, for the commissioner only. Set this to false to hide it: the beta runs without
// it (weeks close and advance on their own from live scores, and waivers settle when their 2 days are
// up). It always shows before the beta has been started, since starting it is the only thing to do then.
const COMMISSIONER_TAB = true;

const ICONS: Record<string, ReactNode> = {
  team: <SportsFootballIcon />,
  players: <PersonSearchIcon />,
  transactions: <SwapHorizIcon />,
  league: <LeaderboardIcon />,
  "news-group": <NewspaperIcon />,
  clubhouse: <GroupsIcon />,
  commissioner: <AdminPanelSettingsIcon />,
};

const labelOf = (id: TabId) => (isSitePage(id) ? SITE_PAGES[id][0] : id === "team" ? "My Team" : TITLES[id][0]);

function inHorizontalScroller(target: EventTarget | null, stop: Element | null): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== stop; el = el.parentElement) {
    const overflowX = getComputedStyle(el).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}

function Panel({ tab }: { tab: TabId }) {
  const { state } = useBeta();
  if (isSitePage(tab)) return SITE_PAGES[tab][1];
  if (tab === "commissioner") return <CommissionerPanel />;
  if (!state) return null;
  switch (tab) {
    case "team":
      return <TeamPanel />;
    case "players":
    case "waivers":
      return <MarketPanels mode={tab} />;
    case "trades":
      return <TradesPanel />;
    case "matchups":
      return <BetaMatchups />;
    case "schedule":
      return <BetaSchedule />;
    case "standings":
      return <BetaStandings state={state} />;
    case "power":
      return <BetaPower state={state} />;
    case "bracket":
      return <BetaBrackets state={state} />;
    case "activity":
      return <BetaActivity state={state} />;
    case "rules":
      return <BetaRules />;
  }
}

function Body({ header }: { header?: ReactNode }) {
  const { me, commissioner, state, loaded, error, clearError, busy } = useBeta();
  const { ready, openLogin } = useAuth();
  const [tab, setTab] = useState<TabId>("team");
  const [menu, setMenu] = useState<{ nav: NavItem; anchor: HTMLElement } | null>(null);
  const swipe = useRef<{ x: number; y: number; t: number; ignore: boolean } | null>(null);
  const [slide, setSlide] = useState<{ dir: 1 | -1; n: number; tab: TabId } | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  // Item to scroll to from a "#tab/item" link; `n` bumps so the same link scrolls again.
  const [target, setTarget] = useState<{ anchor: string; n: number } | null>(null);

  // Before the commissioner starts the beta, the only thing to open is the start button.
  const nav = state ? (commissioner && COMMISSIONER_TAB ? [...NAV_BASE, COMMISH_NAV] : NAV_BASE) : commissioner ? [COMMISH_NAV] : [];
  // A #commissioner link while the tab is off lands on My Team.
  const current: TabId = state ? (tab === "commissioner" && !COMMISSIONER_TAB ? "team" : tab) : "commissioner";
  const order = nav.flatMap((n) => n.tabs);
  const navOf = (id: TabId) => nav.find((n) => n.tabs.includes(id));

  useEffect(() => {
    const sync = () => {
      const found = tabFromHash(window.location.hash);
      if (!found) return;
      setTab(found.tab);
      const { anchor } = found;
      if (anchor) setTarget((t) => ({ anchor, n: (t?.n ?? 0) + 1 }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    // Runs after the tab has rendered, so the item is there to scroll to.
    if (target) document.getElementById(target.anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [target, current, loaded]);

  function select(next: TabId) {
    setTab(next);
    setShowAbout(false);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${next === "team" ? "" : `#${next}`}`);
  }

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    const phone = window.matchMedia("(max-width: 599.95px)").matches;
    swipe.current = { x: t.clientX, y: t.clientY, t: e.timeStamp, ignore: !phone || e.touches.length > 1 || inHorizontalScroller(e.target, e.currentTarget) };
  }

  function onTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start || start.ignore) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || e.timeStamp - start.t > 700) return;
    const next = order[order.indexOf(current) + (dx < 0 ? 1 : -1)];
    if (!next) return;
    setSlide((s) => ({ dir: dx < 0 ? 1 : -1, n: (s?.n ?? 0) + 1, tab: next }));
    select(next);
    window.scrollTo({ top: 0 });
  }

  const sitePage = isSitePage(current);
  const [title, description] = sitePage ? [SITE_PAGES[current][0], ""] : TITLES[current];
  // Red counts on the nav: trades waiting on your answer.
  const tradesWaiting = state && me ? state.trades.filter((t) => waitingOn(t).includes(me)).length : 0;
  const badges: Partial<Record<TabId, number>> = { trades: tradesWaiting };
  const badgeOf = (n: NavItem) => n.tabs.reduce((sum, id) => sum + (badges[id] ?? 0), 0);
  const signedIn = ready && loaded && !!me;

  return (
    <>
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          bgcolor: "background.paper",
          borderBottom: { xs: 2, sm: 3 },
          // The brand green (blue is for buttons in the beta's colors).
          borderColor: "secondary.main",
        }}
      >
        {header}
        {signedIn && nav.length > 0 && (
          <Container maxWidth={false} sx={{ display: { xs: "none", sm: "block" }, borderTop: 1, borderColor: "divider" }}>
            <Tabs
              value={navOf(current)?.id ?? false}
              onChange={(_, id: string) => {
                const n = nav.find((x) => x.id === id);
                if (n && n.tabs.length === 1) select(n.tabs[0]);
              }}
              aria-label="Beta sections"
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{
                minHeight: 48,
                "& .MuiTabs-list, & .MuiTabs-flexContainer": { justifyContent: "safe center" },
                "& .MuiTab-root": { px: { md: 2.5 } },
              }}
            >
              {nav.map((n) =>
                n.tabs.length === 1 ? (
                  <Tab key={n.id} value={n.id} label={n.label} />
                ) : (
                  <Tab
                    key={n.id}
                    value={n.id}
                    label={
                      badgeOf(n) ? (
                        <Badge badgeContent={badgeOf(n)} color="error" sx={{ "& .MuiBadge-badge": { right: -10, top: 2 } }}>
                          {n.label}
                        </Badge>
                      ) : (
                        n.label
                      )
                    }
                    aria-label={badgeOf(n) ? `${n.label}, ${badgeOf(n)} waiting on you` : undefined}
                    icon={<ArrowDropDownIcon />}
                    iconPosition="end"
                    aria-haspopup="menu"
                    onClick={(e) => setMenu({ nav: n, anchor: e.currentTarget })}
                    sx={{ minHeight: 48, pr: { xs: 1, md: 1.5 }, "& .MuiTab-icon": { ml: badgeOf(n) ? 2 : 0 } }}
                  />
                ),
              )}
            </Tabs>
            <Menu
              anchorEl={menu?.anchor}
              open={!!menu}
              onClose={() => setMenu(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
              transformOrigin={{ vertical: "top", horizontal: "left" }}
            >
              {menu?.nav.tabs.map((id) => (
                <MenuItem
                  key={id}
                  selected={current === id}
                  onClick={() => {
                    setMenu(null);
                    select(id);
                  }}
                >
                  {labelOf(id)}
                  {(badges[id] ?? 0) > 0 && <Badge badgeContent={badges[id]} color="error" sx={{ ml: 2.5 }} />}
                </MenuItem>
              ))}
            </Menu>
          </Container>
        )}
      </Box>
      <Box sx={{ height: { xs: 8, md: 16 } }} />

      <Box onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} sx={{ overflowX: "clip", pb: { xs: 8, md: 12 }, minHeight: "60vh" }}>
        <Box
          component="section"
          id={sitePage ? undefined : current}
          key={slide?.tab === current ? `${current}-${slide.n}` : current}
          sx={
            slide?.tab === current
              ? {
                  "@keyframes ff-slide-next": { from: { transform: "translateX(32px)", opacity: 0.4 }, to: { transform: "none", opacity: 1 } },
                  "@keyframes ff-slide-prev": { from: { transform: "translateX(-32px)", opacity: 0.4 }, to: { transform: "none", opacity: 1 } },
                  animation: `${slide.dir === 1 ? "ff-slide-next" : "ff-slide-prev"} 220ms ease-out`,
                  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                }
              : undefined
          }
        >
          {/* A league site page brings its own title and width, as it looks there. */}
          {sitePage && signedIn && state ? (
            <Panel tab={current} />
          ) : (
            /* The stat-heavy tabs use the whole screen on a desktop; reading tabs stay a comfortable width. */
            <Container maxWidth={WIDE_TABS.includes(current) ? "xl" : "md"}>
              {/* Phones skip this banner to save room: the header's Beta chip says the same thing when tapped. */}
              <Alert severity="info" icon={false} sx={{ display: { xs: "none", sm: "flex" }, mb: 3 }}>
                <strong>Beta test.</strong> This is a separate trial of a Yahoo replacement. Nothing you do here changes the lineups, waivers or
                trades on Yahoo or on the league site&apos;s other pages.
              </Alert>

              {!ready || !loaded ? (
                <LinearProgress />
              ) : !me ? (
                <Stack spacing={2} sx={{ alignItems: "flex-start", py: 2 }}>
                  <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
                    Log in to try the beta
                  </Typography>
                  <Typography color="text.secondary">Use the same account as the rest of the league site.</Typography>
                  <Button variant="contained" onClick={openLogin}>
                    Log in
                  </Button>
                </Stack>
              ) : !state && !commissioner ? (
                <Alert severity="warning">The beta hasn&apos;t been started yet. The commissioner has to start it first.</Alert>
              ) : (
                <>
                  {/* On a phone, My Team drops the title (the bottom bar names the tab, the matchup bar the week) to fit the lineup. */}
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ justifyContent: "space-between", alignItems: "baseline", mb: { xs: 0.5, sm: 1 }, display: { xs: current === "team" ? "none" : "flex", sm: "flex" } }}
                  >
                    <Stack direction="row" sx={{ alignItems: "center", minWidth: 0 }}>
                      <Typography variant="h5" component="h2" sx={{ fontWeight: 700, fontSize: { xs: "1.15rem", sm: "1.5rem" } }}>
                        {title}
                      </Typography>
                      {/* On a phone the tab's description waits behind this button, so the content starts higher. */}
                      <IconButton
                        size="small"
                        aria-label={showAbout ? "Hide what this tab is" : "What is this tab?"}
                        aria-expanded={showAbout}
                        onClick={() => setShowAbout((v) => !v)}
                        sx={{ display: { xs: "inline-flex", sm: "none" }, ml: 0.25, color: showAbout ? "primary.main" : "text.secondary" }}
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                      </IconButton>
                    </Stack>
                    {state && (
                      <Typography variant="body2" color="text.secondary">
                        Week {state.week}
                      </Typography>
                    )}
                  </Stack>
                  {/* On a phone the blurb only shows when its ⓘ button is tapped (My Team has no title, so never). */}
                  <Typography
                    color="text.secondary"
                    sx={{ mb: { xs: 1, sm: 3 }, fontSize: { xs: "0.8rem", sm: "1rem" }, display: { xs: showAbout && current !== "team" ? "block" : "none", sm: "block" } }}
                  >
                    {description}
                  </Typography>
                  {busy && <LinearProgress sx={{ mb: 1 }} />}
                  {error && (
                    <Alert severity="error" onClose={clearError} sx={{ mb: 2 }}>
                      {error}
                    </Alert>
                  )}
                  <Panel tab={current} />
                </>
              )}
            </Container>
          )}
        </Box>
      </Box>

      {signedIn && nav.length > 0 && (
        <Box sx={{ display: { xs: "block", sm: "none" } }}>
          <BottomNav
            nav={nav}
            current={current}
            icons={ICONS}
            badges={badges}
            labelOf={(id) => labelOf(id as TabId)}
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
  return (
    <AppBar position="static" color="inherit" elevation={0}>
      <Container maxWidth="xl">
        {/* One line on phones too: once you're logged in, the account links fold into one menu button. */}
        <Toolbar disableGutters sx={{ justifyContent: "space-between", gap: { xs: 1, sm: 1.5 }, flexWrap: user ? "nowrap" : "wrap", rowGap: 0, py: { xs: 0.5, sm: 0 } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0, flex: "1 1 11rem" }}>
            <FootballIcon size={26} sx={{ flexShrink: 0 }} />
            <Typography
              component="h1"
              noWrap
              sx={{
                fontWeight: 700,
                fontFamily: "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif",
                fontSize: { xs: "0.95rem", sm: "1.2rem" },
                letterSpacing: "0.04em",
                textTransform: "uppercase",
                lineHeight: 1.15,
              }}
            >
              Live Defined = Live Racist
            </Typography>
            <Tooltip
              title="Beta test: a separate trial of a Yahoo replacement. Nothing you do here changes Yahoo or the league site's other pages."
              enterTouchDelay={0}
              leaveTouchDelay={5000}
            >
              <Chip label="Beta" size="small" color="warning" sx={{ flexShrink: 0 }} />
            </Tooltip>
          </Stack>
          <Stack direction="row" spacing={{ xs: 0.75, sm: 3 }} sx={{ alignItems: "center", flexShrink: 0, ml: "auto" }}>
            <Link
              href="/"
              underline="hover"
              color="text.secondary"
              variant="body2"
              aria-label="Back to the league site"
              sx={{ whiteSpace: "nowrap", display: { xs: user ? "none" : "inline", sm: "inline" } }}
            >
              ←<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}> League site</Box>
            </Link>
            <AccountMenu compact links={[{ label: "← League site", href: "/" }]} />
            <ColorModeToggle />
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}

export default function BetaApp() {
  return (
    <BetaProvider>
      <PlayerCardProvider>
        <MatchupProvider>
          <Body header={<Header />} />
        </MatchupProvider>
      </PlayerCardProvider>
    </BetaProvider>
  );
}
