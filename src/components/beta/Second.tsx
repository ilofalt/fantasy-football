"use client";

import { useEffect, useState, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RadioButtonUncheckedIcon from "@mui/icons-material/RadioButtonUnchecked";
import { standings } from "@/lib/beta/engine";
import {
  BONUSES,
  eliminated,
  knockedOut,
  onBye,
  SS_FAAB_FULL,
  SS_FAAB_MOST,
  SS_FAAB_START,
  SS_SPOTS,
  weekName,
  weekShort,
} from "@/lib/beta/rules";
import type { BetaState } from "@/lib/beta/types";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { useBeta, useNow } from "./BetaContext";
import { useTeamScore } from "./LeaguePanel";
import { bodyText, DenseTable, Note, Section } from "./ui";

// The few pieces only Second Season has. Everything else on its pages is the beta's.

const deadline = (ms: number) =>
  new Date(ms).toLocaleString([], {
    weekday: "long",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const names = (list: { name: string }[]) => list.map((p) => p.name).join(", ");

// A new key whenever the rules change, so everyone sees them again: v3 has kickers and defenses, and no superflex;
// v4 starts everyone at $55 FAAB.
const WELCOME_KEY = "ss-guillotine-rules-seen-v4";

const WELCOME: [string, string][] = [
  [
    "Win or lose your head",
    "All 12 of us are in one bracket, drawn at random. You play one manager each round of the NFL playoffs. Lose and you're out.",
  ],
  [
    "The guillotine",
    "When you lose, your entire team is dropped to waivers. Everyone still alive can bid on your players, so the teams that are left keep getting better.",
  ],
  [
    "Four rounds",
    "Wild Card, Divisional, Conference Championships, Super Bowl. Everyone plays the Wild Card round, and the 2 losers with the most points get a second life. Last one standing wins.",
  ],
  [
    "Your team",
    "You keep 7 players: QB, RB, WR, TE, FLEX (RB, WR or TE), K and DEF. No bench, except up to 2 players on a bye.",
  ],
  [
    "Stay alive",
    `When a player's NFL team loses, he stops scoring. Replace him through waivers and trades. You start with $${SS_FAAB_START} FAAB and reach $${SS_FAAB_FULL} by trying each part of the app (the list is on My Team). A trade is the only way past $${SS_FAAB_FULL}, to $${SS_FAAB_MOST} at most.`,
  ],
];

/** Greets everyone who opens Second Season with what a guillotine league is, until they've closed it once. `children` waits its turn. */
export function SecondWelcome({ children }: { children: ReactNode }) {
  // Null until this browser's storage has been read.
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(WELCOME_KEY) !== null;
    } catch {
      // Storage can be unavailable (private mode): show it.
    }
    const timer = setTimeout(() => setOpen(!seen), 0);
    return () => clearTimeout(timer);
  }, []);
  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(WELCOME_KEY, "1");
    } catch {
      // ignore
    }
  };
  return (
    <>
      <ResponsiveDialog open={!!open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="ss-welcome">
        <DialogTitle id="ss-welcome" sx={{ pb: 0.5 }}>
          Welcome to the guillotine
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.25}>
            {WELCOME.map(([title, text]) => (
              <Box key={title}>
                <Typography sx={{ fontWeight: 700, fontSize: "0.95rem" }}>{title}</Typography>
                <Typography variant="body2" color="textSecondary">
                  {text}
                </Typography>
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" href="#rules" onClick={close}>
            All the rules
          </Button>
          <Button variant="contained" onClick={close}>
            Got it
          </Button>
        </DialogActions>
      </ResponsiveDialog>
      {open === false && children}
    </>
  );
}

/**
 * A notice that can be shrunk to its headline to give the screen back, and opened again. It stays the way
 * you left it on this device (by `id`, so a new deadline shows in full again).
 */
function FoldAlert({
  id,
  severity,
  title,
  action,
  children,
}: {
  id: string;
  severity: "info" | "warning";
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  const key = `ff-fold-${id}`;
  const [small, setSmall] = useState(() => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () => {
    setSmall(!small);
    try {
      if (small) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
    } catch {}
  };
  return (
    <Alert
      severity={severity}
      sx={small ? { py: 0, "& .MuiAlert-icon, & .MuiAlert-message": { py: 0.75 } } : undefined}
      action={
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          {action}
          <IconButton
            color="inherit"
            size="small"
            aria-label={small ? "Show all of it" : "Minimize"}
            aria-expanded={!small}
            onClick={toggle}
          >
            {small ? <ExpandMoreIcon fontSize="small" /> : <ExpandLessIcon fontSize="small" />}
          </IconButton>
        </Stack>
      }
    >
      <strong>{title}</strong>
      {!small && <> {children}</>}
    </Alert>
  );
}

/** My Team: what needs doing now. */
export function SecondNotes() {
  const { me, state } = useBeta();
  const now = useNow();
  const ss = state?.ss;
  const team = me ? state?.teams[me] : undefined;
  if (!state || !ss || !team || !me) return null;
  const lostIn = ss.gone?.[me];
  if (lostIn !== undefined)
    return (
      <Alert severity="error">
        <strong>You&apos;re out.</strong> You lost in the {weekName(state, lostIn)} round
        {ss.done ? "." : ", and your whole team went to waivers. You can still talk trash in the chat."}
      </Alert>
    );
  const out = team.roster.filter((r) => eliminated(state, r));
  const byes = team.roster.filter((r) => r.slot !== "BN" && r.slot !== "IR" && onBye(state, r));
  const leftover = team.roster.filter((r) => r.slot === "BN" && !onBye(state, r));
  // Before the cut: starters whose NFL team is already out of the playoffs.
  const missed = out.filter((r) => r.slot !== "BN" && r.slot !== "IR");
  return (
    <Stack spacing={1} sx={{ "&:empty": { display: "none" } }}>
      {!ss.cut && now < ss.keepUntil && (
        <FoldAlert
          id={`keep-${ss.keepUntil}`}
          severity={missed.length ? "warning" : "info"}
          title={`Pick the ${SS_SPOTS} you're keeping by ${deadline(ss.keepUntil)}.`}
        >
          Whoever is in your starting spots then stays, and your bench goes to waivers. There&apos;s one RB, one WR and
          one FLEX. Do nothing and your current starters stay. A player listed as Out can be kept on top of them in your
          IR spot. A waiver claim can only drop one of the players you&apos;re keeping.
          {missed.length > 0 &&
            ` Already eliminated from the playoffs: ${names(missed)}. ${missed.length === 1 ? "He" : "They"} won't score.`}
          {!ss.field?.final && " The NFL's regular season is over by then, so you'll know who made the playoffs."}
          {!ss.rolled && " Rosters update to everyone's final Yahoo roster after Week 17."}
        </FoldAlert>
      )}
      {state.weekly?.all && state.weekly.until > now && (
        // The opening waivers (everyone, from the start) clear on their own night, not the usual Tuesday.
        <FoldAlert
          id={`waivers-${state.weekly.until}`}
          severity="warning"
          action={
            <Button color="inherit" size="small" href="#waivers">
              Claims
            </Button>
          }
          title={`Waivers clear ${deadline(state.weekly.until)}, not the usual Tuesday.`}
        >
          Every player in the NFL is on waivers until then, so nobody is a free agent
          {ss.cut
            ? ": the ones just cut and the ones nobody had."
            : ", and the players cut to 7 join them at the cut."}{" "}
          Put in your claims now and rank them: the highest bid on each player wins, and your order decides which of
          yours go through if you run short of FAAB.
        </FoldAlert>
      )}
      {ss.cut && !ss.done && out.length > 0 && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" href="#players">
              Replace
            </Button>
          }
        >
          Out of the playoffs: {names(out)}. {out.length === 1 ? "He won't" : "They won't"} score again.
        </Alert>
      )}
      {ss.cut && byes.length > 0 && (
        <Alert severity="info">
          {names(byes)} {byes.length === 1 ? "is" : "are"} off this round. You can bench up to 2 players on a bye and
          add someone in their place. Bench spots close after the Wild Card round.
        </Alert>
      )}
      {ss.cut && leftover.length > 0 && (
        <Alert severity="warning">
          Byes are over and {names(leftover)} {leftover.length === 1 ? "doesn't" : "don't"} have an open spot. Drop
          someone before the {weekName(state, state.week)} round kicks off, or the app will. You can&apos;t add anyone
          until then.
        </Alert>
      )}
    </Stack>
  );
}

/**
 * My Team: the FAAB still to earn for trying each part of the app. Everyone starts short of the full budget and
 * gets there by doing each required one once; a trade is the only way past it.
 */
export function SecondBonuses() {
  const { me, state } = useBeta();
  const ss = state?.ss;
  if (!me || !ss || ss.done || knockedOut(state, me)) return null;
  const left = BONUSES.filter((b) => !ss.earned[me]?.includes(b.id));
  if (!left.length) return null;
  const need = left.filter((b) => !b.extra).reduce((n, b) => n + b.faab, 0);
  const list = (extra: boolean) => (
    <Box
      component="ul"
      sx={{
        listStyle: "none",
        m: 0,
        p: 0,
        display: "grid",
        columnGap: 2,
        rowGap: 0.25,
        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
      }}
    >
      {BONUSES.filter((b) => b.extra === extra).map((b) => {
        const done = !left.includes(b);
        return (
          <Stack
            component="li"
            key={b.id}
            direction="row"
            spacing={0.75}
            sx={{ alignItems: "center", opacity: done ? 0.55 : 1 }}
          >
            {done ? (
              <CheckCircleIcon titleAccess="Done" color="success" sx={{ fontSize: 16 }} />
            ) : (
              <RadioButtonUncheckedIcon titleAccess="Not yet" sx={{ fontSize: 16, color: "text.secondary" }} />
            )}
            <Typography
              {...(b.tab && !done ? { component: "a", href: `#${b.tab}` } : {})}
              sx={{
                flex: 1,
                minWidth: 0,
                fontSize: bodyText,
                color: "inherit",
                textDecoration: b.tab && !done ? "underline" : "none",
                textUnderlineOffset: 3,
              }}
            >
              {b.label}
            </Typography>
            <Typography sx={{ fontSize: bodyText, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              ${b.faab}
            </Typography>
          </Stack>
        );
      })}
    </Box>
  );
  const hint = { fontSize: { xs: "0.75rem", sm: "0.8rem" }, color: "text.secondary" };
  return (
    <Section title="Earn FAAB" meta={need ? `$${need} to reach $${SS_FAAB_FULL}` : `$${SS_FAAB_FULL} reached`}>
      <Stack spacing={0.75} sx={{ px: { xs: 1.5, sm: 2 }, py: 0.75 }}>
        <Typography sx={hint}>
          Everyone starts with ${SS_FAAB_START}. Do each of these once to reach ${SS_FAAB_FULL}:
        </Typography>
        {list(false)}
        <Typography sx={hint}>
          The only way past ${SS_FAAB_FULL}, to ${SS_FAAB_MOST} at most:
        </Typography>
        {list(true)}
      </Stack>
    </Section>
  );
}

/** Who's still in, then everyone else by how far they got. Points only break ties here. */
export function SecondStandings({ state }: { state: BetaState }) {
  const { me } = useBeta();
  const score = useTeamScore();
  const rows = standings(state)
    .map((r) => {
      const now = score(state.week, r.manager);
      const alive = state.teams[r.manager].roster.filter((p) => !eliminated(state, p)).length;
      const out = state.ss?.gone?.[r.manager];
      return {
        ...r,
        out,
        round: out !== undefined && out < state.week ? null : now.points,
        total: r.pf + (now.final ? 0 : (now.points ?? 0)),
        alive,
      };
    })
    .sort((a, b) =>
      (b.out ?? Infinity) === (a.out ?? Infinity)
        ? b.total - a.total
        : (b.out ?? Infinity) > (a.out ?? Infinity)
          ? 1
          : -1,
    );
  return (
    <Section title="Standings" meta="Last one standing wins">
      <DenseTable>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 32 }}>#</TableCell>
            <TableCell>Manager</TableCell>
            <TableCell align="right">Points</TableCell>
            <TableCell align="right">This round</TableCell>
            <TableCell align="right">Players left</TableCell>
            <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>
              W-L-T
            </TableCell>
            <TableCell align="right">FAAB</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow
              key={r.manager}
              selected={r.manager === me}
              sx={r.out !== undefined ? { opacity: 0.6 } : undefined}
            >
              <TableCell sx={{ color: "text.secondary", fontWeight: 700 }}>{i + 1}</TableCell>
              <TableCell sx={{ fontWeight: r.manager === me ? 700 : 500 }}>
                {r.manager}
                {state.ss?.done && i === 0 && (
                  <Chip
                    size="small"
                    color="success"
                    label="Champion"
                    sx={{ ml: 0.75, height: 18, fontSize: "0.6875rem" }}
                  />
                )}
                {r.out !== undefined && (
                  <Chip
                    size="small"
                    label={`Out · ${weekShort(state, r.out)}`}
                    sx={{ ml: 0.75, height: 18, fontSize: "0.6875rem" }}
                  />
                )}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 700 }}>
                {r.total.toFixed(2)}
              </TableCell>
              <TableCell align="right">{r.round === null ? "–" : r.round.toFixed(2)}</TableCell>
              <TableCell align="right">{r.alive}</TableCell>
              <TableCell align="right" sx={{ display: { xs: "none", sm: "table-cell" } }}>
                {r.w}-{r.l}
                {r.t ? `-${r.t}` : ""}
              </TableCell>
              <TableCell align="right">${state.teams[r.manager].faab}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DenseTable>
      <Note>
        Winning your matchup is what keeps you in, except in the Wild Card round, where the 2 losers with the most
        points go through too. Otherwise points only set the order here. None of this goes in the league&apos;s history.
      </Note>
    </Section>
  );
}

export const SECOND_RULES: [string, string][] = [
  [
    "The game",
    "A guillotine bracket over the NFL playoffs. All 12 managers are drawn at random, and only NFL playoff games count. Win your matchup and you move on; lose and you're out, unless it's the Wild Card round and you're one of the 2 losers with the most points. The last one standing after the Super Bowl wins. None of it counts in the league's history, records or all-time series.",
  ],
  [
    "Guillotine",
    "When you lose, your entire team is dropped to waivers and everyone still in can claim your players. Your open claims and trades are cancelled.",
  ],
  [
    "Bracket",
    "12 managers, then 8, 4 and 2: Wild Card, Divisional, Conference Championships and Super Bowl. Everyone plays in the Wild Card round, paired from the draw: 1 vs 12, 2 vs 11 and so on. The 6 winners go through, and so do the 2 losers with the most points. Those 8 are seeded by the Wild Card round, every winner ahead of every loser and then by points, and the bracket is set from there: 1 vs 8, 4 vs 5, 2 vs 7, 3 vs 6. If one of the 2 losers would play the manager who just beat them, the two swap places. A tie goes to the better draw in the Wild Card round and the better seed after it. A round is final when it closes, a few hours after its last game, so later stat corrections don't change it.",
  ],
  [
    "Your team",
    "You start with your final Yahoo roster and keep 7: whoever is in your starting spots at the deadline (the 7 of your Week 17 starters with the most points this season that fit, unless you change them), plus anyone in your IR spot. Everyone else goes to waivers. The deadline is 11:59 PM Mountain two days after the NFL's last regular-season game, so you'll know which teams made the playoffs. From the start until 11:59 PM two nights after the deadline (Thursday), every player in the NFL is on waivers, whether he's cut or was on nobody's team, so there are no free agents. Put in claims any time before then and rank them; they all settle together that night, highest bid first. A claim can only drop one of the players you're keeping.",
  ],
  [
    "Roster",
    "QB, RB, WR, TE, FLEX, K and DEF. The FLEX holds an RB, WR or TE. The QB spot is for quarterbacks only. Every round has as many NFL teams playing as managers left, so there's a starting QB, TE, K and DEF for everyone. Plus 1 IR spot for a player listed as Out or on injured reserve: he doesn't count against your 7 and doesn't score there, and one on IR at the deadline is kept along with your 7. If he's taken off the injury report while he's there, move him or drop him before you add anyone.",
  ],
  [
    "Bench",
    "Only for players on a bye, up to 2, so only in the Wild Card round. After it, benched players step in for anyone who was knocked out. If you still have more than 7, drop down before the next kickoff or the app drops your lowest scorers.",
  ],
  [
    "Scoring",
    "Live from ESPN. Not PPR; first downs are worth 0.5. Projections are each player's season average, since nobody projects the playoffs.",
  ],
  [
    "Waivers",
    `Everyone starts with $${SS_FAAB_START} FAAB and reaches $${SS_FAAB_FULL} by doing each task under Earn FAAB on My Team once: turn on notifications, post in the chat, put a player on the trade block, have a waiver claim settle, send a trade offer and send something to the Suggestion Box. Completing a trade is the only way past $${SS_FAAB_FULL}, to $${SS_FAAB_MOST} at most. Waivers settle at 11:59 PM Mountain: a dropped player gets at least 2 days, and anyone whose team has played clears Tuesday night. The first waivers are different: every player in the NFL is on waivers until the Thursday after the cut. The highest bid on each player wins him, even if it isn't your first claim; your own claims settle in the order you rank them, so one that wins can leave the next without the FAAB or the spot. A tie goes to whoever is higher on the rolling list, and only the winner of a tie moves to the back. Claims are private until they settle; then every bid shows on Transactions.`,
  ],
  [
    "Trades",
    "Players and FAAB, no draft picks, and no trade deadline. Once every team accepts, the commissioner has 48 hours to veto it, then it goes through. If a team in it runs out of room before then, it has a day to drop someone.",
  ],
];

/** Commissioner: starts it, or starts over. */
export function SecondStart() {
  const { state, run, busy } = useBeta();
  return (
    <Box sx={{ py: 2, borderBottom: 1, borderColor: "divider" }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
        {state ? "Start over" : "Start Second Season"}
      </Typography>
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Typography variant="body2" color="textSecondary">
          Copies every team&apos;s roster from the league site&apos;s latest Yahoo lineups. Once Week 17 is final, every
          team gets its final Yahoo roster, and the league carries on. Waiver claims carry over.
          {state && " Starting over wipes every move made so far. The chat stays."}
        </Typography>
        <Button
          variant="contained"
          color={state ? "error" : "primary"}
          disabled={busy}
          onClick={() => {
            if (state && !window.confirm("Wipe Second Season and start over from Yahoo's rosters?")) return;
            run("init", { confirmReset: !!state });
          }}
        >
          {state ? "Wipe and start over" : "Start"}
        </Button>
      </Stack>
    </Box>
  );
}
