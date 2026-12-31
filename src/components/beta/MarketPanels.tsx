"use client";

import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import LinearProgress from "@mui/material/LinearProgress";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import MenuItem from "@mui/material/MenuItem";
import IconButton from "@mui/material/IconButton";
import StarIcon from "@mui/icons-material/Star";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { clearAt, irProblem, isOutStatus, ownerOf, roomFor, staysOnIr, waiverUntil } from "@/lib/beta/engine";
import { addsClosed, eliminated, keeping, posTeam, rulesOf, weekName } from "@/lib/beta/rules";
import type { BetaPlayer, Pos } from "@/lib/beta/types";
import { useBeta, useNow } from "./BetaContext";
import { PlayerAvatar, PlayerName } from "./PlayerCard";
import { InjuryTag } from "./PlayerNews";
import PlayerGrid, { useStatValue, type SortDir } from "./PlayerGrid";
import { BetaCompare, CompareBar, useCompareList } from "./BetaCompare";
import YahooLock from "./YahooLock";
import { usePrefs } from "@/components/PrefsProvider";
import { LeagueWaivers } from "./LeagueMoves";
import { bodyText, DenseTable, DialogError, Empty, Note, OUTCOME, Section, SectionBody } from "./ui";
import { resultLine, runText } from "@/lib/inbox";

const fmtUntil = (ms: number, now: number) => {
  const left = ms - now;
  if (left <= 0) return "clearing now";
  // Days away (Second Season's opening waivers): the date says more than "19d 3h".
  if (left > 6 * 86_400_000)
    return new Date(ms).toLocaleDateString("en-US", { timeZone: "America/Denver", month: "short", day: "numeric" });
  const h = Math.ceil(left / 3_600_000);
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
};

/** When a claim settles: "settles in 2d 6h", "settles Jan 14", or "settling now" once his waivers are up. */
function SettlesAt({ until, now }: { until: number | null; now: number }) {
  const due = until === null || until <= now;
  const t = due ? "" : fmtUntil(until, now);
  return (
    <Box component="span" title={due ? undefined : `Settles ${clearAt(until)}`} sx={{ fontWeight: 600 }}>
      {due ? "settling now" : until - now > 6 * 86_400_000 ? `settles ${t}` : `settles in ${t}`}
    </Box>
  );
}

export function AddDialog({ player, onClose }: { player: BetaPlayer | null; onClose: () => void }) {
  const { me, state, run, busy, lockedOf, injuryOf, injuriesLoaded } = useBeta();
  const now = useNow();
  const [bid, setBid] = useState("0");
  const [dropId, setDropId] = useState("");
  const [toIr, setToIr] = useState(false);
  const team = me && state ? state.teams[me] : null;
  if (!player || !state || !team) return null;
  const until = waiverUntil(state, player, now);
  // His game just started: he's on waivers as of now, before the league has caught up.
  const onWaivers = until !== null || lockedOf(player);
  const full = !roomFor(state, team, player);
  const closed = addsClosed(state, me);
  const blocked = closed ?? (injuriesLoaded ? irProblem(team, (p) => staysOnIr(injuryOf(p)?.status), dropId) : null);
  // A starter who has played can't be dropped. A bench or IR player can.
  const stuck = (r: { slot: string; team: string } & BetaPlayer) =>
    !onWaivers && lockedOf(r) && r.slot !== "BN" && r.slot !== "IR";
  const canIr = isOutStatus(injuryOf(player)?.status);
  const needDrop = full && !(toIr && canIr);

  const submit = async () => {
    const ok = await run("add", {
      player,
      dropId: dropId || null,
      toIr: toIr && canIr,
      ...(onWaivers ? { bid: Number(bid) } : {}),
    });
    if (ok) onClose();
  };

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="add-title">
      <DialogTitle id="add-title">
        {onWaivers ? "Waiver claim" : "Add"} <PlayerName p={player} />
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography color="textSecondary">
            {player.pos} · {player.team}
            {onWaivers
              ? `. He's on waivers until ${until === null ? "Tuesday night" : clearAt(until)}; the highest FAAB bid wins then, and ties go to whoever is first on the rolling list. Nobody can see your claim before that.`
              : ". He's a free agent, so he joins your team right away."}
          </Typography>
          {onWaivers && (
            <TextField
              label={`FAAB bid ($0 to $${team.faab})`}
              type="number"
              value={bid}
              onChange={(e) => setBid(e.target.value)}
              slotProps={{ htmlInput: { min: 0, max: team.faab, step: 1 } }}
            />
          )}
          {blocked && <Alert severity="warning">{blocked}</Alert>}
          {!state.ss && (
            <FormControlLabel
              control={
                <Checkbox checked={toIr && canIr} disabled={!canIr} onChange={(e) => setToIr(e.target.checked)} />
              }
              label={
                canIr
                  ? "Put him in my IR spot"
                  : "Put him in my IR spot (only players listed as Out or on injured reserve)"
              }
            />
          )}
          <TextField
            select
            label={
              needDrop
                ? state.ss && !state.ss.cut
                  ? "Drop one of the 7 you're keeping"
                  : "Drop (your roster is full)"
                : "Drop (optional)"
            }
            value={dropId}
            onChange={(e) => setDropId(e.target.value)}
            required={needDrop}
          >
            <MenuItem value="">{needDrop ? "Pick a player" : "No one"}</MenuItem>
            {/* Second Season before the cut: only the 7 he's keeping. The bench goes at the cut anyway. */}
            {keeping(state, team.roster).map((r) => (
              <MenuItem key={r.id} value={r.id} disabled={stuck(r) || (needDrop && r.slot === "IR")}>
                {r.name} ({posTeam(state, r)}){stuck(r) ? " · game started" : r.slot === "IR" ? " · on IR" : ""}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <DialogError />
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy || !!blocked || (needDrop && !dropId)}>
          {onWaivers ? "Place claim" : "Add player"}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

function PlayerRow({
  p,
  lead,
  tag,
  below,
  action,
}: {
  p: BetaPlayer;
  lead?: React.ReactNode;
  tag?: React.ReactNode;
  /** A line of its own under the details (when a claim settles). */
  below?: React.ReactNode;
  action: React.ReactNode;
}) {
  const { shownProjOf } = useBeta();
  const proj = shownProjOf(p);
  return (
    <Stack
      component="li"
      direction="row"
      spacing={1}
      sx={{
        alignItems: "center",
        px: { xs: 1.5, sm: 2 },
        py: { xs: 0.75, sm: 1 },
        borderBottom: 1,
        borderColor: "divider",
        "&:hover": { bgcolor: "action.hover" },
      }}
    >
      {lead}
      <PlayerAvatar p={p} size={28} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: 600, fontSize: { xs: "0.85rem", sm: "0.95rem" }, lineHeight: 1.3 }}>
            <PlayerName p={p} />
          </Typography>
          <InjuryTag p={p} short />
        </Stack>
        <Typography
          color="textSecondary"
          // Wraps on a phone: a claim's row is short on room, and who he'd drop has to show.
          sx={{
            fontSize: { xs: "0.75rem", sm: "0.78rem" },
            lineHeight: 1.3,
            whiteSpace: { sm: "nowrap" },
            overflow: { sm: "hidden" },
            textOverflow: "ellipsis",
          }}
        >
          {p.pos} · {p.team}
          {proj !== null ? ` · proj ${proj.toFixed(2)}` : ""}
          {tag ? <> · {tag}</> : null}
        </Typography>
        {below && <Typography sx={{ fontSize: { xs: "0.75rem", sm: "0.78rem" }, lineHeight: 1.3 }}>{below}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

// FLEX is the W/R/T slot: running backs, receivers and tight ends.
const fits = (p: BetaPlayer, want: Pos | "ALL" | "FLEX") =>
  want === "ALL" || (want === "FLEX" ? p.pos === "RB" || p.pos === "WR" || p.pos === "TE" : p.pos === want);

export default function MarketPanels({ mode }: { mode: "players" | "waivers" }) {
  const { league, second, me, state, players, poolLoaded, run, busy, lockedOf } = useBeta();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<Pos | "ALL" | "FLEX">("ALL");
  const [adding, setAdding] = useState<BetaPlayer | null>(null);
  const [show, setShow] = useState<"free" | "wire" | "watch" | "all">("free");
  // Grid sort: any column (see PlayerGrid), highest first; the name sorts A to Z first.
  const [sort, setSort] = useState("proj");
  const [dir, setDir] = useState<SortDir>("desc");
  const [limit, setLimit] = useState(50);
  // Players picked to compare side by side, and whether the comparison is open.
  const compare = useCompareList();
  const [comparing, setComparing] = useState(false);
  // Players you already have a claim in on.
  const claimed = new Set((state?.claims ?? []).filter((c) => c.manager === me).map((c) => c.player.id));
  const { value: statOf, loaded: statsLoaded, failed: statsFailed, season } = useStatValue();
  const onSort = (id: string) => {
    if (id === sort) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSort(id);
      setDir(id === "name" ? "asc" : "desc");
    }
  };
  // Watch list: saved with your settings (one per league), so it's the same on your phone and laptop.
  const { prefs, save: savePrefs } = usePrefs();
  const watchIn = second ? "ss" : "beta";
  const watch = useMemo(() => prefs.watch?.[watchIn] ?? [], [prefs.watch, watchIn]);
  const toggleWatch = (id: string) =>
    savePrefs({ watch: { [watchIn]: watch.includes(id) ? watch.filter((x) => x !== id) : [...watch, id] } });

  const available = useMemo(() => {
    if (!state) return [];
    const q = query.trim().toLowerCase();
    return players
      .filter((p) => {
        const wired = waiverUntil(state, p, now) !== null || lockedOf(p);
        if (show === "all") return true;
        if (show === "watch") return watch.includes(p.id);
        if (ownerOf(state, p.id)) return false;
        return show === "wire" ? wired : true;
      })
      .filter((p) => fits(p, pos))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.team.toLowerCase() === q)
      .sort((a, b) => {
        if (sort === "name") return dir === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        // Players without the stat go to the bottom either way.
        const va = statOf(a, sort);
        const vb = statOf(b, sort);
        const byFpts =
          (statOf(b, "fpts") ?? -Infinity) - (statOf(a, "fpts") ?? -Infinity) || a.name.localeCompare(b.name);
        if (va === null || vb === null) return va === vb ? byFpts : va === null ? 1 : -1;
        return (dir === "asc" ? va - vb : vb - va) || byFpts;
      });
    // statOf changes when the season stats arrive.
  }, [players, state, query, pos, show, sort, dir, watch, now, statOf, lockedOf]);

  // Dropdown suggestions as you type: names starting with what you typed first
  // (first or last name), then names that merely contain it.
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !state) return [];
    const rank = (p: BetaPlayer) => {
      const n = p.name.toLowerCase();
      if (n.startsWith(q)) return 0;
      if (n.split(" ").some((w) => w.startsWith(q))) return 1;
      return n.includes(q) ? 2 : p.team.toLowerCase() === q ? 3 : 9;
    };
    return players
      .filter((p) => !ownerOf(state, p.id) && fits(p, pos) && rank(p) < 9)
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [players, state, query, pos]);

  if (!state || !me) return null;
  if (league && mode === "waivers") return <LeagueWaivers me={me} state={state} />;
  const team = state.teams[me];
  // Dropped players, each with the later of his own 2 days and Tuesday night if his team has played.
  const onWire = Object.values(state.onWaivers)
    .map((w) => ({ player: w.player, until: waiverUntil(state, w.player, now) ?? 0 }))
    .filter((w) => w.until > now && !eliminated(state, w.player))
    .sort((a, b) => a.until - b.until);
  const weekly = state.weekly && state.weekly.until > now ? state.weekly : null;

  if (mode === "players") {
    return (
      <Stack spacing={{ xs: 1, md: 2 }}>
        {!poolLoaded || players.length < 40 ? (
          <Typography variant="body2" color="textSecondary">
            The full NFL player list isn&apos;t loaded yet, so only players already in the league show here. The
            commissioner builds it with <code>npm run beta:players</code>.
          </Typography>
        ) : null}
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1, alignItems: "center" }}>
          {/* On phones the search takes its own line and the position chips scroll sideways on one line. */}
          <Autocomplete
            freeSolo
            autoComplete
            size="small"
            options={suggestions}
            filterOptions={(o) => o}
            getOptionLabel={(o) => (typeof o === "string" ? o : o.name)}
            getOptionKey={(o) => (typeof o === "string" ? o : o.id)}
            inputValue={query}
            onInputChange={(_, v) => setQuery(v)}
            renderOption={({ key, ...props }, o) => (
              <li key={key} {...props}>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{o.name}</Typography>
                  <Typography variant="body2" color="textSecondary">
                    {o.pos} · {o.team}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(params) => <TextField {...params} label="Search players or team" />}
            sx={{ width: { xs: "100%", sm: "auto" }, minWidth: { sm: 240 } }}
          />
          <Stack
            direction="row"
            spacing={{ xs: 0.5, sm: 1 }}
            sx={{
              alignItems: "center",
              overflowX: { xs: "auto", sm: "visible" },
              maxWidth: "100%",
              pb: { xs: 0.25, sm: 0 },
            }}
          >
            {(
              ["ALL", ...rulesOf(state).positions.flatMap((x) => (x === "TE" ? [x, "FLEX" as const] : [x]))] as const
            ).map((p) => (
              <Chip
                key={p}
                size="small"
                label={p === "ALL" ? "All" : p === "FLEX" ? "Flex" : p}
                color={pos === p ? "primary" : "default"}
                onClick={() => setPos(p)}
                sx={{ flexShrink: 0 }}
              />
            ))}
          </Stack>
        </Stack>
        <Stack
          direction="row"
          spacing={{ xs: 0.5, sm: 1 }}
          sx={{
            flexWrap: { xs: "nowrap", sm: "wrap" },
            overflowX: { xs: "auto", sm: "visible" },
            rowGap: 1,
            alignItems: "center",
            "& .MuiChip-root": { flexShrink: 0 },
          }}
        >
          {(
            [
              ["free", "Available"],
              ["wire", "On waivers"],
              ["watch", `Watch list (${watch.length})`],
              ["all", "All players"],
            ] as const
          )
            // The league site knows who Yahoo's game-time waivers hold (their team has kicked off), not
            // who was dropped in the last 2 days.
            .map(([k, l]) => (
              <Chip
                key={k}
                size="small"
                label={l}
                variant={show === k ? "filled" : "outlined"}
                color={show === k ? "primary" : "default"}
                onClick={() => setShow(k)}
              />
            ))}
        </Stack>
        <Typography variant="body2" color="textSecondary" sx={{ fontSize: { xs: "0.75rem", sm: "0.875rem" } }}>
          {statsLoaded
            ? `${season} season stats from ESPN. Sort by any stat.`
            : statsFailed
              ? "Season stats aren't available right now. Projections and this week's points still work."
              : "Loading season stats…"}
        </Typography>
        <CompareBar
          ids={compare.ids}
          onRemove={compare.remove}
          onClear={compare.clear}
          onOpen={() => setComparing(true)}
        />
        <PlayerGrid
          rows={available.slice(0, limit)}
          pos={pos}
          sortKey={sort}
          sortDir={dir}
          onSort={onSort}
          value={statOf}
          status={(p) => {
            const until = waiverUntil(state, p, now);
            const owner = ownerOf(state, p.id);
            const who = owner === me ? "Your team" : owner;
            if (owner) return eliminated(state, p) ? `${who} · Eliminated` : (who ?? "");
            // The league site goes by the schedule alone (see BetaContext): its live scores can still be last
            // week's after Tuesday's clear.
            return until !== null ? `Waivers · ${fmtUntil(until, now)}` : lockedOf(p) && !league ? "Waivers" : "FA";
          }}
          actions={(p) => {
            const owner = ownerOf(state, p.id);
            return (
              <Stack direction="row" sx={{ alignItems: "center" }}>
                <IconButton
                  size="small"
                  aria-label={compare.ids.includes(p.id) ? `Take ${p.name} out of the comparison` : `Compare ${p.name}`}
                  aria-pressed={compare.ids.includes(p.id)}
                  title={compare.ids.includes(p.id) ? "In the comparison" : "Compare"}
                  onClick={() => compare.toggle(p.id)}
                  color={compare.ids.includes(p.id) ? "primary" : "default"}
                  sx={{ p: { xs: 1, md: 0.625 } }}
                >
                  <CompareArrowsIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  aria-label={watch.includes(p.id) ? "Remove from watch list" : "Add to watch list"}
                  onClick={() => toggleWatch(p.id)}
                  sx={{ p: { xs: 1, md: 0.625 } }}
                >
                  {watch.includes(p.id) ? (
                    <StarIcon fontSize="small" color="warning" />
                  ) : (
                    <StarBorderIcon fontSize="small" />
                  )}
                </IconButton>
                {!owner && claimed.has(p.id) ? (
                  // A claim is already in on him: change the bid from the Waivers tab.
                  <Tooltip title="Your claim is in. Change your bid on the Waivers tab.">
                    <span>
                      <Button
                        size="small"
                        variant="contained"
                        disabled
                        sx={{
                          minWidth: 0,
                          minHeight: { xs: 36, md: 0 },
                          px: 1,
                          py: { xs: 0, md: 0.25 },
                          fontSize: { xs: "0.75rem", md: "0.8125rem" },
                        }}
                      >
                        Claimed
                      </Button>
                    </span>
                  </Tooltip>
                ) : (
                  !owner && (
                    // On a phone the league site leaves out a button that can't be used there.
                    <YahooLock sx={{ display: { xs: "none", md: "inline-flex" } }}>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={busy}
                        onClick={() => setAdding(p)}
                        sx={{
                          minWidth: 0,
                          minHeight: { xs: 36, md: 0 },
                          px: 1,
                          py: { xs: 0, md: 0.25 },
                          fontSize: { xs: "0.75rem", md: "0.8125rem" },
                        }}
                      >
                        {waiverUntil(state, p, now) !== null || (!league && lockedOf(p)) ? "Claim" : "Add"}
                      </Button>
                    </YahooLock>
                  )
                )}
              </Stack>
            );
          }}
        />
        {available.length > limit && (
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Typography variant="body2" color="textSecondary">
              Showing {limit} of {available.length}.
            </Typography>
            <Button size="small" onClick={() => setLimit((n) => n + 50)}>
              Show 50 more
            </Button>
          </Stack>
        )}
        {available.length === 0 && (
          <Typography color="textSecondary" sx={{ display: { xs: "none", md: "block" } }}>
            No players match.
          </Typography>
        )}
        {comparing && (
          <BetaCompare
            ids={compare.ids}
            onAdd={compare.add}
            onRemove={compare.remove}
            onClose={() => setComparing(false)}
            onPickup={(p) => {
              setComparing(false);
              setAdding(p);
            }}
          />
        )}
        {adding && <AddDialog key={adding.id} player={adding} onClose={() => setAdding(null)} />}
      </Stack>
    );
  }

  const mine = state.claims
    .filter((c) => c.manager === me)
    .sort((a, b) => (a.priority ?? a.createdAt) - (b.priority ?? b.createdAt));
  const move = (i: number, d: number) => {
    const ids = mine.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run("reorder-claims", { ids });
  };
  const myPriority = state.waiverPriority.indexOf(me) + 1;
  const maxFaab = Math.max(1, ...Object.values(state.teams).map((t) => t.faab));
  // Dropped players you haven't claimed: the ones you have are in Your claims, so they aren't listed twice.
  const unclaimed = onWire.filter((w) => !mine.some((c) => c.player.id === w.player.id));
  // Your latest waiver results, shown at the top for 2 days after they settle.
  const lastRun = state.waiverRuns?.[me]?.[0];
  const recent = lastRun && now - lastRun.at < 2 * 86_400_000 ? lastRun : null;

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.75 }}>
        <Chip size="small" color="primary" label={`FAAB $${team.faab}`} />
        {myPriority > 0 && (
          <Chip
            size="small"
            variant="outlined"
            label={`Waiver priority #${myPriority} of ${state.waiverPriority.length}`}
          />
        )}
        <Chip size="small" variant="outlined" label={`${mine.length} claim${mine.length === 1 ? "" : "s"} in`} />
        <Chip size="small" variant="outlined" label={`${onWire.length} dropped, on waivers`} />
      </Stack>

      {recent && (
        <Section
          title="Last waivers"
          meta={new Date(recent.at).toLocaleDateString("en-US", {
            timeZone: "America/Denver",
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        >
          <SectionBody sx={{ gap: 0.75 }}>
            <Typography sx={{ fontWeight: 600, fontSize: bodyText }}>{runText(recent)}</Typography>
            <Stack component="ul" spacing={0.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
              {recent.results.map((r, n) => {
                const { Icon: Mark, color, label } = OUTCOME[r.outcome];
                return (
                  <Stack component="li" key={n} direction="row" spacing={0.75} sx={{ alignItems: "flex-start" }}>
                    <Mark aria-label={label} sx={{ fontSize: 18, mt: "1px", color, flexShrink: 0 }} />
                    <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                      {resultLine(r)}
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          </SectionBody>
        </Section>
      )}

      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" },
          alignItems: "start",
        }}
      >
        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          <Section
            title="Your claims"
            meta={mine.length > 0 ? `$${mine.reduce((s, c) => s + c.bid, 0)} bid in total` : undefined}
          >
            {mine.length === 0 ? (
              <Empty>No claims in. Pick someone from On waivers now, or claim from the Players tab.</Empty>
            ) : (
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {mine.map((c, i) => (
                  <PlayerRow
                    key={c.id}
                    p={c.player}
                    lead={
                      <Box
                        sx={{
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          bgcolor: i === 0 ? "primary.main" : "action.selected",
                          color: i === 0 ? "primary.contrastText" : "text.primary",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                        title={`Claim #${i + 1}: settled ${i === 0 ? "first" : `after #${i}`}`}
                      >
                        {i + 1}
                      </Box>
                    }
                    below={<SettlesAt until={waiverUntil(state, c.player, now)} now={now} />}
                    tag={
                      // Only when the claim drops someone or goes to IR; an empty tag would leave a stray "·".
                      (c.dropId || c.toIr) && (
                        <>
                          {c.dropId && (
                            <>
                              {"drops "}
                              {(() => {
                                const d = team.roster.find((r) => r.id === c.dropId);
                                if (!d) return "a player";
                                // Second Season: he's been moved to the bench since, so he goes at the cut.
                                const cutAnyway = !keeping(state, [d]).length;
                                return (
                                  <>
                                    <PlayerName p={d} />
                                    {cutAnyway && (
                                      <Box component="span" sx={{ color: "warning.main", fontWeight: 600 }}>
                                        {" "}
                                        (on your bench: he goes at the cut, so claim him again with one of your 7)
                                      </Box>
                                    )}
                                  </>
                                );
                              })()}
                            </>
                          )}
                          {c.toIr ? `${c.dropId ? " · " : ""}to IR` : ""}
                        </>
                      )
                    }
                    action={
                      <Stack direction="row" spacing={0.25} sx={{ alignItems: "center" }}>
                        <Chip
                          size="small"
                          color="success"
                          label={`$${c.bid}`}
                          sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", mr: 0.5 }}
                        />
                        <IconButton
                          size="small"
                          aria-label="Move claim up"
                          disabled={busy || i === 0}
                          onClick={() => move(i, -1)}
                          sx={{ p: 0.25 }}
                        >
                          <KeyboardArrowUpIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label="Move claim down"
                          disabled={busy || i === mine.length - 1}
                          onClick={() => move(i, 1)}
                          sx={{ p: 0.25 }}
                        >
                          <KeyboardArrowDownIcon fontSize="small" />
                        </IconButton>
                        <Button
                          size="small"
                          color="error"
                          disabled={busy}
                          onClick={() => run("cancel-claim", { claimId: c.id })}
                          sx={{ minWidth: 0, px: 0.75, fontSize: "0.75rem" }}
                        >
                          Cancel
                        </Button>
                      </Stack>
                    }
                  />
                ))}
              </Box>
            )}
            <Note>
              {mine.length > 1 &&
                "The highest bid on a player wins him. Your order decides which of your claims goes first: if #1 wins, it’s done before #2, so if #1 leaves you short of FAAB or a spot (or drops the same player), #2 fails. You can bid more in total than you have. "}
              Nobody else can see your claims until they settle.
            </Note>
          </Section>

          <Section title="On waivers now" meta={unclaimed.length > 0 ? "Soonest to clear first" : undefined}>
            {weekly?.all && (
              <Note>
                Every player in the NFL is on waivers until {clearAt(weekly.until)}: nobody is a free agent until then.{" "}
                {state.ss?.cut
                  ? "That's the ones cut to 7 and the ones nobody had. "
                  : "The players cut to 7 join them at the cut. "}
                Claim anyone from the Players tab and rank your claims. They all settle together, highest bid first.
              </Note>
            )}
            {weekly && !weekly.all && (
              <Note>
                Everyone whose team has played in{" "}
                {state.ss ? `the ${weekName(state, weekly.week)} round` : `Week ${weekly.week}`} is on waivers until{" "}
                {clearAt(weekly.until)}. Claim them from the Players tab. Dropped players are listed here.
              </Note>
            )}
            {onWire.length === 0 ? (
              <Empty>
                No dropped players right now. They sit here for at least 2 days before they become free agents.
              </Empty>
            ) : unclaimed.length === 0 ? (
              <Empty>You have a claim in on everyone who&apos;s been dropped. They&apos;re in Your claims.</Empty>
            ) : (
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {unclaimed.map((w) => {
                  const soon = w.until - now < 12 * 3_600_000;
                  return (
                    <PlayerRow
                      key={w.player.id}
                      p={w.player}
                      action={
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                          <Chip
                            size="small"
                            variant={soon ? "filled" : "outlined"}
                            color={soon ? "warning" : "default"}
                            label={`clears ${fmtUntil(w.until, now)}`}
                            sx={{ fontVariantNumeric: "tabular-nums" }}
                          />
                          <Button
                            size="small"
                            variant="contained"
                            disabled={busy}
                            onClick={() => setAdding(w.player)}
                            sx={{ minWidth: 0, px: 1.25, py: 0.25, fontSize: "0.75rem", whiteSpace: "nowrap" }}
                          >
                            Claim
                          </Button>
                        </Stack>
                      }
                    />
                  );
                })}
              </Box>
            )}
          </Section>
        </Stack>

        <Stack spacing={1.5} sx={{ minWidth: 0 }}>
          <Section title="Waiver order" meta="Ties go to the higher spot">
            <DenseTable>
              <TableBody>
                {state.waiverPriority.map((m, i) => {
                  const faab = state.teams[m]?.faab ?? 0;
                  const you = m === me;
                  return (
                    <TableRow key={m} sx={{ bgcolor: you ? "action.selected" : undefined }}>
                      <TableCell sx={{ width: 28, color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
                      <TableCell sx={{ fontWeight: you ? 700 : 400 }}>
                        {m}
                        {you && (
                          <Chip
                            size="small"
                            label="you"
                            color="primary"
                            sx={{ ml: 0.75, height: 18, fontSize: "0.6875rem" }}
                          />
                        )}
                      </TableCell>
                      <TableCell sx={{ width: { xs: 110, sm: 140 } }}>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                          <LinearProgress
                            variant="determinate"
                            value={(faab / maxFaab) * 100}
                            color={you ? "primary" : "inherit"}
                            sx={{ flex: 1, height: 6, borderRadius: 3, color: you ? undefined : "text.disabled" }}
                            aria-hidden
                          />
                          <Box component="span" sx={{ minWidth: 34, textAlign: "right", fontWeight: 600 }}>
                            ${faab}
                          </Box>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </DenseTable>
          </Section>
        </Stack>
      </Box>
      {adding && <AddDialog key={adding.id} player={adding} onClose={() => setAdding(null)} />}
    </Stack>
  );
}
