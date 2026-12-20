"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import Matchups from "./Matchups";
import ToiletBowl from "./ToiletBowl";
import News from "./News";
import Managers from "./Managers";
import Playoffs from "./Playoffs";
import Rivalries from "./Rivalries";
import Trades from "./Trades";
import Waivers from "./Waivers";
import WeeklyReport from "./WeeklyReport";
import TradingCards from "./TradingCards";
import SportsBook from "./SportsBook";
import SuggestionBox from "./SuggestionBox";
import Superlatives from "./Superlatives";
import HistoryCorner from "./HistoryCorner";
import { parseHash } from "@/lib/permalink";
import BottomNav from "./BottomNav";
import Commissioner from "./Commissioner";
import { useAuth } from "./AuthProvider";
import { COMMISSIONER } from "@/content/managers";

// The site is a static export served straight from S3, so extra pages would
// 404 on refresh without a CloudFront rewrite. Tabs live on the one page
// instead, with the URL hash (#news, #report, #playoffs, #toiletbowl, #rivalries, #managers, #trades, #waivers, #cards, #sportsbook, #suggestions, #superlatives, #history)
// making each one linkable. "#<tab>/<item>" links to a specific story, award,
// trade, or section within a tab.
export const TABS = [
  { id: "matchups", label: "Matchups" },
  { id: "sportsbook", label: "SportsBook" },
  { id: "news", label: "News" },
  { id: "report", label: "Weekly Report" },
  { id: "playoffs", label: "Playoffs" },
  { id: "toiletbowl", label: "Toilet Bowl" },
  { id: "managers", label: "Managers" },
  { id: "rivalries", label: "Rivalries" },
  { id: "cards", label: "Trading Cards" },
  { id: "suggestions", label: "Suggestion Box" },
  { id: "superlatives", label: "Superlatives" },
  { id: "trades", label: "Track Trades" },
  { id: "waivers", label: "Waiver Wire" },
  { id: "history", label: "History Corner" },
  // In the League menu for the commissioner only (see navFor).
  { id: "commissioner", label: "Commissioner" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

// The tab bar: single tabs, plus groups that open a dropdown of their tabs.
type NavItem = { id: string; label: string; tabs: readonly TabId[] };
export const NAV: readonly NavItem[] = [
  { id: "matchups", label: "Matchups", tabs: ["matchups"] },
  { id: "sportsbook", label: "SportsBook", tabs: ["sportsbook"] },
  { id: "news-group", label: "News", tabs: ["news", "report"] },
  { id: "postseason", label: "Postseason", tabs: ["playoffs", "toiletbowl"] },
  { id: "league", label: "League", tabs: ["managers", "cards", "suggestions", "superlatives"] },
  { id: "history-group", label: "History", tabs: ["history", "rivalries"] },
  { id: "transactions", label: "Transactions", tabs: ["trades", "waivers"] },
];

const PANELS: Record<TabId, ReactNode> = {
  matchups: <Matchups />,
  news: <News />,
  report: <WeeklyReport />,
  playoffs: <Playoffs />,
  toiletbowl: <ToiletBowl />,
  rivalries: <Rivalries />,
  managers: <Managers />,
  trades: <Trades />,
  waivers: <Waivers />,
  cards: <TradingCards />,
  sportsbook: <SportsBook />,
  suggestions: <SuggestionBox />,
  superlatives: <Superlatives />,
  history: <HistoryCorner />,
  commissioner: <Commissioner />,
};

const labelOf = (id: TabId) => TABS.find((t) => t.id === id)!.label;
/** The tab bar for this visitor: the commissioner also gets Commissioner under League. */
const navFor = (commish: boolean): readonly NavItem[] =>
  commish ? NAV.map((n) => (n.id === "league" ? { ...n, tabs: [...n.tabs, "commissioner" as TabId] } : n)) : NAV;

/** True if the touch started inside something that scrolls sideways (a wide table, a carousel). */
function inHorizontalScroller(target: EventTarget | null, stop: Element | null): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== stop; el = el.parentElement) {
    const overflowX = getComputedStyle(el).overflowX;
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}
/** The bar item a tab sits under (a tab not in this visitor's bar, like Commissioner, shows under League). */
const navIn = (nav: readonly NavItem[], id: TabId) => nav.find((n) => n.tabs.includes(id)) ?? nav.find((n) => n.id === "league")!;

function tabFromHash(hash: string): TabId {
  const { tab } = parseHash(hash);
  return TABS.some((t) => t.id === tab) ? (tab as TabId) : "matchups";
}


/**
 * The header and section tabs stick to the top together, full width, above the
 * selected panel.
 */
export default function LeagueTabs({ header }: { header?: ReactNode } = {}) {
  const [tab, setTab] = useState<TabId>("matchups");
  // Item to scroll to; `n` bumps so re-clicking the same link scrolls again.
  const [target, setTarget] = useState<{ anchor: string; n: number } | null>(null);
  // Phones: swipe left/right between sections. `dir` slides the new panel in from that side.
  const swipe = useRef<{ x: number; y: number; t: number; ignore: boolean } | null>(null);
  const [slide, setSlide] = useState<{ dir: 1 | -1; n: number; tab: TabId } | null>(null);
  // The open dropdown, if any.
  const [menu, setMenu] = useState<{ nav: NavItem; anchor: HTMLElement } | null>(null);
  const { user } = useAuth();
  const commish = user?.manager === COMMISSIONER;
  const nav = useMemo(() => navFor(commish), [commish]);
  const navOf = (id: TabId) => navIn(nav, id);
  /** Swipe order on phones: the bottom bar's order, groups expanded. */
  const swipeOrder = nav.flatMap((n) => n.tabs);

  useEffect(() => {
    // Sync from the URL on load and on back/forward. This runs after
    // hydration, so the server-rendered HTML always starts on Matchups.
    const sync = () => {
      setTab(tabFromHash(window.location.hash));
      const { anchor } = parseHash(window.location.hash);
      if (anchor) setTarget((t) => ({ anchor, n: (t?.n ?? 0) + 1 }));
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    // Runs after the selected tab has rendered, so the item exists.
    if (target) document.getElementById(target.anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [target, tab]);

  function select(next: TabId) {
    setTab(next);
    const hash = next === "matchups" ? "" : `#${next}`;
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
  }

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    const phone = window.matchMedia("(max-width: 599.95px)").matches;
    swipe.current = {
      x: t.clientX,
      y: t.clientY,
      t: Date.now(),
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
    // A quick, mostly sideways flick; vertical scrolling and slow drags don't count.
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - start.t > 700) return;
    const i = swipeOrder.indexOf(tab);
    const next = swipeOrder[i + (dx < 0 ? 1 : -1)];
    if (!next) return;
    setSlide((s) => ({ dir: dx < 0 ? 1 : -1, n: (s?.n ?? 0) + 1, tab: next }));
    select(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: "appBar",
          bgcolor: "background.paper",
          borderBottom: { xs: 2, sm: 3 },
          borderColor: "primary.main",
        }}
      >
        {header}
        {/* On phones the sections move to the bottom bar (BottomNav); the header stays up here. */}
        <Container maxWidth={false} sx={{ display: { xs: "none", sm: "block" }, borderTop: header ? 1 : 0, borderColor: "divider" }}>
          <Tabs
            value={navOf(tab).id}
            onChange={(_, id: string) => {
              const item = nav.find((n) => n.id === id);
              // Groups open their dropdown (in the Tab's onClick) instead of switching.
              if (item && item.tabs.length === 1) select(item.tabs[0]);
            }}
            aria-label="League sections"
            variant="scrollable"
            scrollButtons="auto"
            allowScrollButtonsMobile
            sx={{
              minHeight: 48,
              // Centered when every tab fits; scrolls (with arrows) only when it doesn't.
              "& .MuiTabs-list, & .MuiTabs-flexContainer": { justifyContent: "safe center" },
              "& .MuiTab-root": { px: { md: 2.5 } },
            }}
          >
            {nav.map((n) =>
              n.tabs.length === 1 ? (
                <Tab key={n.id} value={n.id} label={n.label} id={`tab-${n.id}`} aria-controls={`panel-${n.tabs[0]}`} />
              ) : (
                <Tab
                  key={n.id}
                  value={n.id}
                  label={n.label}
                  id={`tab-${n.id}`}
                  icon={<ArrowDropDownIcon />}
                  iconPosition="end"
                  aria-haspopup="menu"
                  aria-expanded={menu?.nav.id === n.id}
                  onClick={(e) => setMenu({ nav: n, anchor: e.currentTarget })}
                  sx={{ minHeight: 48, pr: { xs: 1, md: 1.5 }, "& .MuiTab-icon": { ml: 0 } }}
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
                selected={tab === id}
                onClick={() => {
                  setMenu(null);
                  select(id);
                }}
              >
                {labelOf(id)}
              </MenuItem>
            ))}
          </Menu>
        </Container>
      </Box>
      <Box sx={{ height: { xs: 8, md: 16 } }} />
      <Box
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        sx={{
          // Room for the slide-in without a sideways scrollbar.
          overflowX: "clip",
          "@keyframes ff-slide-next": { from: { transform: "translateX(32px)", opacity: 0.4 }, to: { transform: "none", opacity: 1 } },
          "@keyframes ff-slide-prev": { from: { transform: "translateX(-32px)", opacity: 0.4 }, to: { transform: "none", opacity: 1 } },
        }}
      >
        {TABS.map((t) => (
          <Box
            key={slide?.tab === t.id ? `${t.id}-${slide.n}` : t.id}
            role="tabpanel"
            id={`panel-${t.id}`}
            aria-labelledby={`tab-${navOf(t.id).id}`}
            hidden={tab !== t.id}
            sx={
              t.id === tab && slide?.tab === t.id
                ? {
                    animation: `${slide.dir === 1 ? "ff-slide-next" : "ff-slide-prev"} 220ms ease-out`,
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                  }
                : undefined
            }
          >
            {tab === t.id && PANELS[t.id]}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: { xs: "block", sm: "none" } }}>
        <BottomNav
          nav={nav}
          current={tab}
          labelOf={(id) => labelOf(id as TabId)}
          onSelect={(id) => {
            select(id as TabId);
            // Like a phone app: a new section starts at the top.
            window.scrollTo({ top: 0 });
          }}
        />
      </Box>
    </>
  );
}
