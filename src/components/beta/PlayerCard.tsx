"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { ownerOf } from "@/lib/beta/engine";
import { loadNews, loadProfile, type NewsItem, type Profile, type ProfileTable } from "@/lib/beta/client";
import type { BetaPlayer } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { AddDialog } from "./MarketPanels";
import { InjuryTag } from "./PlayerNews";
import { ProposeDialog } from "./TradesPanel";

// Yahoo-style player window: click a player's picture and get his bio and
// draft history, season stats, game log and news, with buttons to add him,
// claim him off waivers, drop him or start a trade for him.

const OpenCard = createContext<(p: BetaPlayer) => void>(() => {});
export const useOpenCard = () => useContext(OpenCard);

const headshot = (espn: string | null, p: BetaPlayer) =>
  p.pos === "DEF"
    ? `https://a.espncdn.com/i/teamlogos/nfl/500/${(p.team === "WAS" ? "wsh" : p.team).toLowerCase()}.png`
    : espn
      ? `https://a.espncdn.com/i/headshots/nfl/players/full/${espn}.png`
      : undefined;

/** The square picture next to a player's name. Clicking it opens his window. */
export function PlayerAvatar({ p, size = 40 }: { p: BetaPlayer; size?: number }) {
  const open = useOpenCard();
  const { espnIdOf } = useBeta();
  return (
    <ButtonBase onClick={() => open(p)} aria-label={`Open ${p.name}`} sx={{ borderRadius: 1, flexShrink: 0 }}>
      <Avatar variant="rounded" src={headshot(espnIdOf(p), p)} alt="" sx={{ width: size, height: size, fontSize: size * 0.4, bgcolor: "action.hover", color: "text.secondary", "& img": { objectFit: "cover" } }}>
        {p.pos}
      </Avatar>
    </ButtonBase>
  );
}

function Grid({ t }: { t: ProfileTable }) {
  return (
    <Box sx={{ overflowX: "auto", mb: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {t.title}
      </Typography>
      <Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap", px: 1, fontVariantNumeric: "tabular-nums" } }}>
        <TableHead>
          <TableRow>
            {t.labels.map((l, i) => (
              <TableCell key={`${l}-${i}`} align={i === 0 ? "left" : "right"} sx={{ fontWeight: 700 }}>
                {l}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {t.rows.map((r) => (
            <TableRow key={r.key}>
              {r.cells.map((c, i) => (
                <TableCell key={i} align={i === 0 ? "left" : "right"}>
                  {c}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

const when = (s: string) => {
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
};

function CardDialog({ p, onClose }: { p: BetaPlayer; onClose: () => void }) {
  const { me, state, injuryOf, espnIdOf, pointsOf, run, busy } = useBeta();
  const [tab, setTab] = useState<"overview" | "log" | "stats">("overview");
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [news, setNews] = useState<NewsItem[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [trading, setTrading] = useState(false);
  const id = espnIdOf(p);
  const injury = injuryOf(p);

  useEffect(() => {
    if (!id) {
      setProfile(null);
      setNews([]);
      return;
    }
    loadProfile(id).then(setProfile);
    loadNews(id).then((r) => setNews(r.news));
  }, [id]);

  if (!state || !me) return null;
  const owner = ownerOf(state, p.id);
  const wire = state.onWaivers[p.id];
  const onWire = !!wire && wire.until > Date.now();
  const pts = pointsOf(p);

  const status = owner
    ? owner === me
      ? "On your team"
      : `On ${owner}'s team`
    : onWire
      ? `On waivers · clears ${new Date(wire.until).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}`
      : "Free agent";

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm">
      <Stack direction="row" spacing={2} sx={{ px: 3, pt: 2.5, alignItems: "center" }}>
        <Avatar variant="rounded" src={headshot(id, p)} alt="" sx={{ width: 72, height: 72, bgcolor: "action.hover", color: "text.secondary", "& img": { objectFit: "cover" } }}>
          {p.pos}
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            {p.name}
          </Typography>
          <Typography color="text.secondary">
            {p.pos} · {p.team}
          </Typography>
          <Stack direction="row" spacing={0.75} sx={{ mt: 0.5, flexWrap: "wrap", rowGap: 0.5 }}>
            <Chip size="small" label={status} color={owner ? "default" : "success"} variant={owner ? "outlined" : "filled"} />
            <InjuryTag p={p} />
            {pts !== null && <Chip size="small" color="primary" label={`${pts.toFixed(2)} pts this week`} />}
          </Stack>
        </Box>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ mt: 1.5, borderBottom: 1, borderColor: "divider" }}>
        <Tab value="overview" label="Overview" />
        <Tab value="log" label="Game log" />
        <Tab value="stats" label="Stats" />
      </Tabs>

      <DialogContent sx={{ minHeight: 220 }}>
        {tab !== "overview" && profile === undefined && <CircularProgress size={24} />}

        {tab === "overview" && (
          <Stack spacing={2}>
            {injury && (
              <Typography>
                <strong>{injury.status}</strong>
                {injury.detail ? ` (${injury.detail})` : ""}
                {injury.comment ? `. ${injury.comment}` : ""}
              </Typography>
            )}
            {profile === undefined ? (
              <CircularProgress size={24} />
            ) : profile && profile.bio.length > 0 ? (
              <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 2, rowGap: 0.5 }}>
                {profile.bio.map(([k, v]) => (
                  <Box key={k} sx={{ display: "contents" }}>
                    <Typography component="dt" variant="body2" color="text.secondary">
                      {k}
                    </Typography>
                    <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                      {v}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {p.pos === "DEF" ? "Team defenses don't have a bio." : id ? "His bio isn't available right now." : "His bio needs the player list rebuilt (npm run beta:players)."}
              </Typography>
            )}
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                News
              </Typography>
              {news === null ? (
                <CircularProgress size={20} />
              ) : news.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No recent news.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {news.slice(0, 4).map((n, i) => (
                    <div key={`${n.published}-${i}`}>
                      <Typography sx={{ fontWeight: 700 }} variant="body2">
                        {n.headline}{" "}
                        <Typography component="span" variant="caption" color="text.secondary">
                          {when(n.published)}
                        </Typography>
                      </Typography>
                      {n.body && (
                        <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                          {n.body}
                        </Typography>
                      )}
                      {n.link && (
                        <Link href={n.link} target="_blank" rel="noopener noreferrer" variant="body2">
                          Read more
                        </Link>
                      )}
                    </div>
                  ))}
                </Stack>
              )}
            </Box>
          </Stack>
        )}

        {tab === "log" &&
          profile !== undefined &&
          (profile?.gamelog ? <Grid t={profile.gamelog} /> : <Typography color="text.secondary">No game log available.</Typography>)}

        {tab === "stats" &&
          profile !== undefined &&
          (profile && profile.stats.length > 0 ? profile.stats.map((t) => <Grid key={t.title} t={t} />) : <Typography color="text.secondary">No season stats available.</Typography>)}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2, flexWrap: "wrap", rowGap: 1 }}>
        <Button onClick={onClose}>Close</Button>
        {owner === me ? (
          <Button
            color="error"
            disabled={busy}
            onClick={async () => {
              if (window.confirm(`Drop ${p.name}? He goes on waivers for 2 days.`) && (await run("drop", { playerId: p.id }))) onClose();
            }}
          >
            Drop
          </Button>
        ) : owner ? (
          <Button variant="contained" onClick={() => setTrading(true)}>
            Trade for {p.name.split(" ").slice(-1)[0]}
          </Button>
        ) : (
          <Button variant="contained" onClick={() => setAdding(true)}>
            {onWire ? "Claim off waivers" : "Add player"}
          </Button>
        )}
      </DialogActions>

      {adding && <AddDialog player={p} onClose={() => setAdding(false)} />}
      {trading && owner && <ProposeDialog initial={{ to: owner, getPlayers: [p.id] }} onClose={() => setTrading(false)} />}
    </ResponsiveDialog>
  );
}

export default function PlayerCardProvider({ children }: { children: ReactNode }) {
  const [card, setCard] = useState<BetaPlayer | null>(null);
  return (
    <OpenCard.Provider value={setCard}>
      {children}
      {card && <CardDialog key={card.id} p={card} onClose={() => setCard(null)} />}
    </OpenCard.Provider>
  );
}
