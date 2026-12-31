"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Portal from "@mui/material/Portal";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import CloseIcon from "@mui/icons-material/Close";
import ResponsiveDialog, { SideRoom } from "@/components/ResponsiveDialog";
import { clearAt, liveEntryOf, ownerOf, waiverUntil } from "@/lib/beta/engine";
import { liveNow, posTeam } from "@/lib/beta/rules";
import LiveGameBox from "@/components/LiveGameBox";
import StatsPoints from "./StatsPopover";
import { paceColor, useInGame } from "./LivePlay";
import PlayerStatTable from "@/components/PlayerStatTable";
import { loadNews, loadProfile, loadSeed, type NewsItem, type Profile } from "@/lib/beta/client";
import type { BetaPlayer, BetaSeed, LogEntry, Pos } from "@/lib/beta/types";
import type { ChatTargetInput } from "@/lib/beta/chat";
import { ReactButton } from "./Chat";
import { trades } from "@/content/trades";
import { seasonDrops, seasonPickups, weekDrops, weekPickups } from "@/content/waivers";
import { DialogError } from "./ui";
import { useBeta, useNow } from "./BetaContext";
import { AddDialog } from "./MarketPanels";
import PlayerHighlights from "./PlayerHighlights";
import { InjuryTag, NewsList } from "./PlayerNews";
import { ProposeDialog } from "./TradesPanel";
import VsRank from "./VsRank";
import YahooLock from "./YahooLock";

// Yahoo-style player window: click a player's picture and get his game this week, news,
// season stats, game log and moves, with buttons to add him, claim him off waivers, drop
// him or start a trade for him.

const OpenCard = createContext<(p: BetaPlayer, react?: ChatTargetInput | null) => void>(() => {});
export const useOpenCard = () => useContext(OpenCard);

/**
 * What a player's card can React to when opened from inside this (a lineup in a matchup). On a
 * phone the card puts the React button in its top corner, since the matchup rows have no room.
 */
const ReactTarget = createContext<ChatTargetInput | null>(null);
export const CardReactTarget = ReactTarget.Provider;

/** The square picture next to a player's name. Clicking it opens his window. */
export function PlayerAvatar({ p, size = 40 }: { p: BetaPlayer; size?: number | { xs: number; sm: number } }) {
  const open = useOpenCard();
  const react = useContext(ReactTarget);
  const { photoOf } = useBeta();
  return (
    <ButtonBase onClick={() => open(p, react)} aria-label={`Open ${p.name}`} sx={{ borderRadius: 1, flexShrink: 0 }}>
      <Avatar
        variant="rounded"
        src={photoOf(p)}
        alt=""
        sx={{
          width: size,
          height: size,
          fontSize: typeof size === "number" ? size * 0.4 : { xs: size.xs * 0.4, sm: size.sm * 0.4 },
          bgcolor: "action.hover",
          color: "text.secondary",
          // Headshots keep the face in frame; team logos fit whole, like the league site.
          p: p.pos === "DEF" ? 0.5 : 0,
          "& img": p.pos === "DEF" ? { objectFit: "contain" } : { objectFit: "cover", objectPosition: "top" },
        }}
      >
        {p.pos}
      </Avatar>
    </ButtonBase>
  );
}

/** A player's name that opens his window when clicked. Use it anywhere a player is listed. */
export function PlayerName({ p, label }: { p: BetaPlayer; label?: string }) {
  const open = useOpenCard();
  const react = useContext(ReactTarget);
  return (
    <Link
      component="button"
      type="button"
      underline="hover"
      color="inherit"
      onClick={() => open(p, react)}
      sx={{
        font: "inherit",
        fontWeight: "inherit",
        textAlign: "left",
        verticalAlign: "baseline",
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "inherit",
      }}
    >
      {label ?? p.name}
    </Link>
  );
}

/** A clickable name for a player known only by id (trades store ids plus names). */
export function PlayerById({ id, name }: { id: string; name?: string }) {
  const { players } = useBeta();
  const found = players.find((x) => x.id === id);
  const [base, team = ""] = id.split("|");
  return (
    <PlayerName p={found ?? { id, name: name ?? base, pos: "" as Pos, team }} label={name ?? found?.name ?? base} />
  );
}

/** Text (like a transaction line) with every player name in it made clickable. */
export function LinkedText({ text }: { text: string }) {
  const { players } = useBeta();
  const hits = useMemo(
    () =>
      players.filter((p) => p.name.length > 3 && text.includes(p.name)).sort((a, b) => b.name.length - a.name.length),
    [players, text],
  );
  const parts: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    let best: { at: number; p: BetaPlayer } | null = null;
    for (const p of hits) {
      const at = rest.indexOf(p.name);
      if (at >= 0 && (!best || at < best.at)) best = { at, p };
    }
    if (!best) {
      parts.push(rest);
      break;
    }
    if (best.at > 0) parts.push(rest.slice(0, best.at));
    parts.push(<PlayerName key={k++} p={best.p} />);
    rest = rest.slice(best.at + best.p.name.length);
  }
  return <>{parts.map((x, i) => (typeof x === "string" ? <Fragment key={`t${i}`}>{x}</Fragment> : x))}</>;
}

/** His moves in the real (Yahoo) league this season, from the site's trade and waiver trackers. */
// The starting rosters, fetched once for every player window.
let seedPromise: Promise<BetaSeed | null> | null = null;
const seedOnce = () => (seedPromise ??= loadSeed());

/** One line of a player's history: when, and who moved him. No points, just the moves. */
type Move = { at: number; text: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Dec 9" from the trackers, with the year worked out from the season (Jan and Feb are the next year). */
function trackerDate(d: string, season: number): number {
  const m = MONTHS.indexOf(d.slice(0, 3));
  const day = Number(d.replace(/\D+/g, "")) || 1;
  if (m < 0) return 0;
  return new Date(m < 2 ? season + 1 : season, m, day, 12).getTime();
}

/** His trades, pickups and drops in the real (Yahoo) league this season, from the site's trackers. */
function yahooMoves(name: string, season: number): Move[] {
  const out: Move[] = [];
  for (const t of trades) {
    const [a, b] = t.sides;
    for (const [side, other] of [
      [a, b],
      [b, a],
    ] as const)
      if (side.received.some((x) => x.name === name))
        out.push({
          at: new Date(`${t.date}T12:00:00`).getTime(),
          text: `Traded from ${other.manager} to ${side.manager}`,
        });
  }
  const seen = new Set<string>();
  for (const p of [...weekPickups, ...seasonPickups]) {
    const k = `add|${p.manager}|${p.added}`;
    if (p.player !== name || seen.has(k)) continue;
    seen.add(k);
    out.push({
      at: trackerDate(p.added, season),
      text: `${p.manager} picked him up${p.method === "Waiver" ? " off waivers" : ""}`,
    });
  }
  for (const d of [...weekDrops, ...seasonDrops]) {
    const k = `drop|${d.manager}|${d.dropped}`;
    if (d.player !== name || seen.has(k)) continue;
    seen.add(k);
    out.push({ at: trackerDate(d.dropped, season), text: `${d.manager} dropped him` });
  }
  return out;
}

/** The beta's own log, boiled down to the moves that changed where he is. */
function betaMoves(log: LogEntry[], name: string): Move[] {
  const out: Move[] = [];
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  for (const l of log) {
    if (!l.text.includes(name)) continue;
    const t = l.text;
    let m: RegExpMatchArray | null;
    if (l.kind === "add") {
      if ((m = t.match(new RegExp(`^(.+?) added ${esc} \\(`)))) out.push({ at: l.at, text: `${m[1]} picked him up` });
      else if ((m = t.match(new RegExp(`^(.+?) added .* and dropped ${esc}\\.$`))))
        out.push({ at: l.at, text: `${m[1]} dropped him` });
    } else if (l.kind === "drop") {
      if ((m = t.match(/^(.+?) dropped /))) out.push({ at: l.at, text: `${m[1]} dropped him` });
    } else if (l.kind === "waiver") {
      if ((m = t.match(new RegExp(`^(.+?) won ${esc} \\(`))))
        out.push({ at: l.at, text: `${m[1]} picked him up off waivers` });
      else if ((m = t.match(new RegExp(`^(.+?) won .*, dropping ${esc}\\.`))))
        out.push({ at: l.at, text: `${m[1]} dropped him` });
      else if (t.startsWith(`${name} cleared waivers`)) out.push({ at: l.at, text: "Cleared waivers, free agent" });
    } else if (l.kind === "trade") {
      if ((m = t.match(/^Trade done: (.+?) sent (.*) to (.+?) for (.*)\.$/))) {
        const fromFirst = m[2].split(", ").includes(name);
        out.push({ at: l.at, text: fromFirst ? `Traded from ${m[1]} to ${m[3]}` : `Traded from ${m[3]} to ${m[1]}` });
      } else if ((m = t.match(/^Trade done between [^:]+: (.*)\.$/))) {
        // A three-way trade: "A sent X to B; B sent Y to C; C sent Z to A."
        for (const part of m[1].split("; ")) {
          const leg = part.match(/^(.+?) sent (.*) to (.+)$/);
          if (leg && leg[2].split(", ").includes(name))
            out.push({ at: l.at, text: `Traded from ${leg[1]} to ${leg[3]} (three-way trade)` });
        }
      }
    }
  }
  return out;
}

const PANEL_WIDTH = 440;

/** True on a computer-sized screen, where a player opens in a side panel instead of a popup. */
function useDesktop() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });
}

/** A side panel on desktop, over the page (which stays put), and a bottom sheet on a phone. */
function CardShell({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const desktop = useDesktop();
  // A player tapped inside a window (a matchup) opens in the same panel, drawn over the window, which
  // moves left to make room (SideRoom). Out of a window it sits just above the header, under any window.
  const [inWindow] = useState(() => !!document.querySelector(".MuiDialog-root"));
  if (!desktop) {
    return (
      <ResponsiveDialog
        open
        onClose={onClose}
        fullWidth
        maxWidth="sm"
        aria-labelledby="player-card-name"
        // One height for every tab, so the tabs don't jump under your thumb as you switch.
        paperSx={{ height: "min(calc(100dvh - 32px), 760px)" }}
      >
        {children}
      </ResponsiveDialog>
    );
  }
  const panel = (
    <Drawer
      variant="persistent"
      anchor="right"
      open
      slotProps={{
        paper: {
          sx: {
            width: PANEL_WIDTH,
            maxWidth: "100vw",
            backgroundImage: "none",
            borderLeft: 1,
            borderColor: "divider",
            boxShadow: 8,
            // Over a window it shares the window's layer and, added to the page after it, sits on top; a
            // window opened from the panel (Add player) comes later still and sits on top of the panel.
            zIndex: (t) => (inWindow ? t.zIndex.modal : t.zIndex.appBar + 1),
          },
        },
      }}
    >
      <IconButton
        aria-label="Close player"
        onClick={onClose}
        size="small"
        sx={{ position: "absolute", top: 8, right: 8, zIndex: 1 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
      {children}
    </Drawer>
  );
  return inWindow ? <Portal>{panel}</Portal> : panel;
}

function CardDialog({ p, react, onClose }: { p: BetaPlayer; react: ChatTargetInput | null; onClose: () => void }) {
  const {
    league,
    second,
    me,
    state,
    live,
    injuryOf,
    espnIdOf,
    photoOf,
    pointsOf,
    statsOf,
    projOf,
    liveProjOf,
    lockedOf,
    gameOf,
    run,
    busy,
  } = useBeta();
  const inGame = useInGame();
  // The league site is open to everyone, so it reads the public copies.
  const open = !!league;
  // Highlights are only on the beta for now, not the league site or Second Season.
  const clips = !league && !second;
  const [tab, setTab] = useState<"overview" | "log" | "stats" | "highlights" | "history">("overview");
  const [loadedProfile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [loadedNews, setNews] = useState<NewsItem[] | null>(null);
  const [seed, setSeed] = useState<BetaSeed | null>(null);
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const [trading, setTrading] = useState(false);
  const id = espnIdOf(p);
  // A team defense has no ESPN page, but it does have a game log.
  const profileId = id ?? (p.pos === "DEF" ? `def-${p.team}` : null);
  const injury = injuryOf(p);

  useEffect(() => {
    seedOnce().then(setSeed);
  }, []);
  useEffect(() => {
    if (profileId) loadProfile(profileId, open).then(setProfile);
    if (!id) return;
    loadNews(id, open).then((r) => setNews(r.news));
  }, [id, profileId, open]);
  // No ESPN id means there is nothing to load.
  const profile = profileId ? loadedProfile : null;
  const news = id ? loadedNews : [];

  if (!state || (!me && !league)) return null;
  // Every time he changed hands this season, the real league first and then the beta, oldest first.
  const moves = [...yahooMoves(p.name, state.season), ...betaMoves(state.log, p.name)];
  // Where he was when the beta started, unless a move above already says how he got there. Yahoo
  // can't be asked for the draft, and the trackers only list notable pickups, so this is as far
  // back as the site can see for most players.
  const startedAt = state.log.find((l) => l.text.startsWith("The beta started"))?.at ?? 0;
  const seedOwner = seed
    ? Object.entries(seed.teams).find(([, t]) => t.roster.some((r) => r.name === p.name))?.[0]
    : undefined;
  if (
    !league &&
    !state.ss &&
    seedOwner &&
    !moves.some(
      (m) =>
        (!startedAt || m.at <= startedAt) &&
        (m.text.endsWith(` to ${seedOwner}`) || m.text.startsWith(`${seedOwner} picked him up`)),
    )
  )
    moves.push({ at: startedAt, text: `On ${seedOwner}'s team when the beta started` });
  moves.sort((a, b) => a.at - b.at);
  const owner = ownerOf(state, p.id);
  const until = owner ? null : waiverUntil(state, p, now);
  const onWire = until !== null || (!league && !owner && lockedOf(p));
  const claimed = !owner && state.claims.some((c) => c.manager === me && c.player.id === p.id);
  // A bench or IR player can be dropped even after he plays.
  const benched =
    owner === me && state.teams[owner!].roster.some((r) => r.id === p.id && (r.slot === "BN" || r.slot === "IR"));
  const pts = pointsOf(p);
  const proj = projOf(p);

  // Phones: React sits in the card's top corner. Opened from a matchup it's about that lineup;
  // anywhere else, about where he is on another team's roster this week.
  const reactTo: ChatTargetInput | null =
    react ??
    (owner && owner !== me
      ? {
          kind: "lineup",
          week: state.week,
          manager: owner,
          playerId: p.id,
          ...(league
            ? { yahoo: true as const, name: p.name, slot: state.teams[owner].roster.find((r) => r.id === p.id)?.slot }
            : {}),
        }
      : null);

  const status = owner
    ? owner === me
      ? "On your team"
      : `On ${owner}'s team`
    : onWire
      ? `On waivers${until === null ? "" : ` · clears ${clearAt(until)}`}`
      : "Free agent";

  return (
    <CardShell onClose={onClose}>
      {reactTo && (
        <Box sx={{ display: { xs: "block", md: "none" }, position: "absolute", top: 20, right: 12, zIndex: 1 }}>
          <ReactButton compact target={reactTo} />
        </Box>
      )}
      <Stack direction="row" spacing={2} sx={{ px: 3, pt: 2.5, pr: 6, alignItems: "center" }}>
        <Avatar
          variant="rounded"
          src={photoOf(p)}
          alt=""
          sx={{
            width: 72,
            height: 72,
            bgcolor: "action.hover",
            color: "text.secondary",
            "& img": { objectFit: "cover" },
          }}
        >
          {p.pos}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography id="player-card-name" variant="h6" component="h2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {p.name}
          </Typography>
          <Typography color="textSecondary">{posTeam(state, p)}</Typography>
          <Stack direction="row" spacing={0.75} sx={{ mt: 0.5, flexWrap: "wrap", rowGap: 0.5 }}>
            <Chip
              size="small"
              label={status}
              color={owner ? "default" : "success"}
              variant={owner ? "outlined" : "filled"}
            />
            <InjuryTag p={p} />
            {pts !== null && (
              <Chip
                size="small"
                color="primary"
                label={
                  <StatsPoints points={pts} stats={statsOf(p)}>
                    {pts.toFixed(2)} pts this week
                  </StatsPoints>
                }
              />
            )}
            {pts === null && proj !== null && (
              <Chip size="small" variant="outlined" label={`${proj.toFixed(2)} projected this week`} />
            )}
          </Stack>
        </Box>
      </Stack>

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        variant="fullWidth"
        // On a phone a long tab (Game log) would squeeze this row and run the yellow line into the label, so the
        // row keeps its height and each label stays on one line.
        sx={{
          mt: 1.5,
          borderBottom: 1,
          borderColor: "divider",
          flexShrink: 0,
          "& .MuiTab-root": {
            whiteSpace: "nowrap",
            minWidth: "max-content",
            px: 1,
            // The beta's fifth tab only fits with smaller labels.
            ...(clips && { px: 0.5, fontSize: "0.75rem", letterSpacing: "0.01em" }),
          },
        }}
      >
        <Tab value="overview" label="Overview" />
        <Tab value="log" label="Game log" />
        <Tab value="stats" label="Stats" />
        {clips && <Tab value="highlights" label="Highlights" />}
        <Tab value="history" label="History" />
      </Tabs>

      <DialogContent sx={{ minHeight: 220 }}>
        {(tab === "log" || tab === "stats") && profile === undefined && <CircularProgress size={24} />}

        {clips && tab === "highlights" && <PlayerHighlights p={p} />}

        {tab === "history" && (
          <Stack spacing={1}>
            {moves.length === 0 ? (
              <Typography color="textSecondary">No trades, pickups or drops this season.</Typography>
            ) : (
              <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, position: "relative" }}>
                {moves.map((mv, i) => (
                  <Box
                    component="li"
                    key={`${mv.at}-${i}`}
                    sx={{
                      display: "flex",
                      gap: 1.5,
                      alignItems: "baseline",
                      py: 0.75,
                      borderBottom: i < moves.length - 1 ? 1 : 0,
                      borderColor: "divider",
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      sx={{ width: 52, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}
                    >
                      {mv.at ? new Date(mv.at).toLocaleDateString([], { month: "short", day: "numeric" }) : ""}
                    </Typography>
                    <Typography variant="body2">{mv.text}</Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Stack>
        )}

        {tab === "overview" && (
          <Stack spacing={2}>
            {/* His game this week: the opponent, its rank against him and the day, then live: status, points so far, box score and the stats that scored. */}
            {(() => {
              const thisWeek = live && liveNow(state, live) ? live : null;
              const g = gameOf(p.team);
              const game = g && typeof g === "object" ? g : null;
              return (
                <LiveGameBox
                  game={thisWeek?.games[p.team] ?? null}
                  entry={thisWeek ? liveEntryOf(thisWeek, p) : null}
                  opponent={
                    g === "bye"
                      ? "Bye week"
                      : g === "out"
                        ? "Eliminated"
                        : g === "tbd"
                          ? "Game TBD"
                          : game
                            ? `${game.home ? "vs" : "@"} ${game.opp}`
                            : undefined
                  }
                  kickoff={game?.start}
                  rank={<VsRank team={p.team} pos={p.pos} />}
                  // Live while he's playing; once it's over, what he was projected for next to what he scored.
                  projected={thisWeek?.games[p.team]?.state === "in" ? liveProjOf(p) : proj}
                  color={paceColor(inGame(p).pace)}
                  eliminated={!!game?.out}
                />
              );
            })()}
            {injury && (
              <Typography>
                <strong>{injury.status}</strong>
                {injury.detail ? ` (${injury.detail})` : ""}
                {injury.comment ? `. ${injury.comment}` : ""}
              </Typography>
            )}
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                News
              </Typography>
              {news === null ? (
                <CircularProgress size={20} />
              ) : news.length === 0 ? (
                <Typography variant="body2" color="textSecondary">
                  No recent news.
                </Typography>
              ) : (
                <NewsList p={p} items={news.slice(0, 4)} />
              )}
            </Box>
          </Stack>
        )}

        {tab === "log" &&
          profile !== undefined &&
          (profile?.gamelog ? (
            <PlayerStatTable t={profile.gamelog} who={{ name: p.name, pos: p.pos, team: p.team }} />
          ) : (
            <Typography color="textSecondary">No games this season, or ESPN isn&apos;t answering right now.</Typography>
          ))}

        {tab === "stats" &&
          profile !== undefined &&
          (profile && profile.stats.length > 0 ? (
            profile.stats.map((t) => <PlayerStatTable key={t.title} t={t} />)
          ) : (
            <Typography color="textSecondary">
              {p.pos === "DEF"
                ? "Team defenses don't have season stats here. Their points are on the Game log tab."
                : "No season stats available right now."}
            </Typography>
          ))}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2, flexWrap: "wrap", rowGap: 1 }}>
        {/* The trade and add dialogs opened from here show their own. */}
        {!trading && !adding && <DialogError />}
        <Button onClick={onClose}>Close</Button>
        {owner && owner === me ? (
          <YahooLock>
            <Button
              color="error"
              disabled={busy || (lockedOf(p) && !benched)}
              onClick={async () => {
                if (
                  window.confirm(`Drop ${p.name}? He goes on waivers for at least 2 days.`) &&
                  (await run("drop", { playerId: p.id }))
                )
                  onClose();
              }}
            >
              Drop
            </Button>
          </YahooLock>
        ) : owner ? (
          <YahooLock>
            <Button variant="contained" onClick={() => setTrading(true)}>
              Trade for {p.name.split(" ").slice(-1)[0]}
            </Button>
          </YahooLock>
        ) : claimed ? (
          // A claim is already in on him: the bid is changed on the Waivers tab.
          <Button variant="contained" disabled>
            Claimed · change it on Waivers
          </Button>
        ) : (
          <YahooLock>
            <Button variant="contained" onClick={() => setAdding(true)}>
              {onWire ? "Claim off waivers" : "Add player"}
            </Button>
          </YahooLock>
        )}
      </DialogActions>

      {adding && <AddDialog player={p} onClose={() => setAdding(false)} />}
      {trading && owner && (
        <ProposeDialog initial={{ to: owner, getPlayers: [p.id] }} onClose={() => setTrading(false)} />
      )}
    </CardShell>
  );
}

export default function PlayerCardProvider({ children }: { children: ReactNode }) {
  const desktop = useDesktop();
  // n: each open is a fresh card, so one opened again from a window lands on top of it.
  const [card, setCard] = useState<{ p: BetaPlayer; react: ChatTargetInput | null; n: number } | null>(null);
  const open = useCallback(
    (p: BetaPlayer, react?: ChatTargetInput | null) =>
      setCard((c) => ({ p, react: react ?? null, n: (c?.n ?? 0) + 1 })),
    [],
  );
  return (
    <OpenCard.Provider value={open}>
      <SideRoom.Provider value={card && desktop ? PANEL_WIDTH : 0}>
        {children}
        {card && <CardDialog key={card.n} p={card.p} react={card.react} onClose={() => setCard(null)} />}
      </SideRoom.Provider>
    </OpenCard.Provider>
  );
}
