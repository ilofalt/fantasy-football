"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { FAAB_UPDATED, faabFor } from "@/content/faab";
import { useLiveSnapshot } from "@/lib/live/useLiveWeek";
import { COMMISSIONER } from "@/content/managers";
import { acceptBet, cancelBet, counterBet, settleBet, type BetsResponse } from "@/lib/bets/client";
import { betHeading, sidesOf } from "@/lib/bets/kinds";
import { applyBets, useBets } from "@/lib/bets/store";
import { type Bet, COMMISSIONER_TITLE, faabOnTheLine, isPush, responderOf, settledNet } from "@/lib/bets/types";
import { parseHash } from "@/lib/permalink";
import { useLeague } from "@/lib/season/leagueStore";
import { useAuth } from "@/components/AuthProvider";
import FaabBalances from "./FaabBalances";
import Permalink from "@/components/Permalink";
import Leaderboard from "./sportsbook/Leaderboard";
import PlaceBet from "./sportsbook/PlaceBet";

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ p: { xs: 2.5, md: 3 } }}>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
          {subtitle}
        </Typography>
      )}
      {children}
    </Card>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 120 }}>
      <Typography variant="caption" color="textSecondary" sx={{ textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </Typography>
      <Typography variant="h5" component="p" sx={{ fontSize: "1.9rem", fontWeight: 700, lineHeight: 1.15 }}>
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", lineHeight: 1.4 }}>
          {hint}
        </Typography>
      )}
    </Box>
  );
}

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
/** "Isaiah bets 5 FAAB that Ethan scores over 120.5" (export: the league chat's bet card says the same). */
export const betLine = (b: Bet) => `${b.bettor} bets ${b.amount} FAAB that ${sidesOf(b).bettor}`;

type Act = (run: () => Promise<BetsResponse>) => Promise<boolean>;

// A bet's share link is "#sportsbook/bet-<id>".
const betAnchor = (id: string) => `bet-${id}`;
const HIGHLIGHT = { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 8, borderRadius: 1 } as const;

/** The id of the bet named in the URL's share link, or null. */
function useLinkedBetId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      const { tab, anchor } = parseHash(window.location.hash);
      setId(tab === "sportsbook" && anchor?.startsWith("bet-") ? anchor.slice(4) : null);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return id;
}

/** One bet that's still being decided: open, or being countered back and forth. */
function OpenBetRow({
  bet,
  me,
  isCommissioner,
  available,
  busy,
  act,
  highlight,
}: {
  bet: Bet;
  me: string;
  isCommissioner: boolean;
  available: number;
  busy: boolean;
  act: Act;
  highlight: boolean;
}) {
  const [countering, setCountering] = useState(false);
  const [counter, setCounter] = useState("");

  const countered = bet.status === "countered";
  const mine = bet.bettor === me;
  const inBet = mine || bet.taker === me;
  const responder = countered ? responderOf(bet) : null;
  // Anyone but the bettor can answer an open bet; only one side's turn at a time once it's countered.
  const myTurn = countered ? responder === me : !mine;
  const canAfford = bet.amount <= available;

  const counterNumber = Number(counter);
  const counterValid =
    Number.isInteger(counterNumber) && counterNumber >= 1 && counterNumber !== bet.amount && counterNumber <= available;

  const sides = sidesOf(bet);
  let title = betLine(bet);
  let note = mine ? "Waiting for someone to accept or counter" : `Accept it to bet that ${sides.taker}`;
  if (countered) {
    title = `${bet.bettor} bets ${bet.taker} ${bet.amount} FAAB that ${sides.bettor}`;
    note = `${bet.offeredBy} is asking ${bet.amount} FAAB. ${
      myTurn ? "Your move." : inBet ? `Waiting on ${responder}.` : `Locked between ${bet.bettor} and ${bet.taker}.`
    }`;
  }

  return (
    <Box id={betAnchor(bet.id)} sx={highlight ? HIGHLIGHT : undefined}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}
      >
        <Box>
          <Typography sx={{ fontWeight: 600 }}>
            {title}
            {countered && <Chip size="small" label="Countered" sx={{ ml: 1 }} />}
          </Typography>
          <Typography variant="body2" color="textSecondary">
            {betHeading(bet)} · {note}
          </Typography>
          {myTurn && !canAfford && (
            <Typography variant="body2" color="error">
              You need {bet.amount} FAAB available to accept this. Counter with less?
            </Typography>
          )}
        </Box>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {myTurn && (
            <>
              <Button
                variant="contained"
                size="small"
                disabled={busy || !canAfford}
                onClick={() => act(() => acceptBet(bet.id, bet.amount))}
              >
                Accept bet
              </Button>
              <Button variant="outlined" size="small" disabled={busy} onClick={() => setCountering((c) => !c)}>
                Counter
              </Button>
            </>
          )}
          {(inBet || isCommissioner) && (
            <Button size="small" color="inherit" disabled={busy} onClick={() => act(() => cancelBet(bet.id))}>
              {!inBet ? "Void" : countered ? "Walk away" : "Withdraw"}
            </Button>
          )}
          <Permalink tab="sportsbook" anchor={betAnchor(bet.id)} label="this bet" share={false} />
        </Stack>
      </Stack>
      {myTurn && countering && (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 1.5 }}>
          <TextField
            size="small"
            type="number"
            label="Your counter (FAAB)"
            value={counter}
            onChange={(e) => setCounter(e.target.value)}
            slotProps={{ htmlInput: { min: 1, max: available, step: 1 } }}
            helperText={
              counter && counterNumber === bet.amount
                ? "That's the same amount. Accept the bet instead."
                : counter && counterNumber > available
                  ? `You only have ${available} available.`
                  : `Higher or lower than ${bet.amount}, up to ${available}.`
            }
            error={!!counter && !counterValid}
          />
          <Box>
            <Button
              variant="contained"
              size="small"
              disabled={busy || !counterValid}
              onClick={async () => {
                if (await act(() => counterBet(bet.id, counterNumber, bet.amount))) {
                  setCountering(false);
                  setCounter("");
                }
              }}
            >
              Send counter
            </Button>
          </Box>
        </Stack>
      )}
    </Box>
  );
}

export default function SportsBook() {
  const { user, ready, openLogin } = useAuth();
  const linkedId = useLinkedBetId();
  const scrolledTo = useRef<string | null>(null);
  const manager = user?.manager;
  const { bets, error: loadError } = useBets(!!manager);
  const [actionError, setActionError] = useState<string | null>(null);
  const error = actionError ?? loadError;
  const [busy, setBusy] = useState(false);

  // The week bets are open on: this one, or once it's over and next week's matchups are set, that one.
  const live = useLiveSnapshot();
  const { results, next } = useLeague();
  const week = live.status === "final" && next ? next : live;

  // Once the bets arrive, bring a shared bet into view (it didn't exist yet when the tab opened).
  useEffect(() => {
    if (!linkedId || !bets || scrolledTo.current === linkedId) return;
    const el = document.getElementById(betAnchor(linkedId));
    if (el) {
      scrolledTo.current = linkedId;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [linkedId, bets]);

  const act = async (run: () => Promise<BetsResponse>) => {
    setBusy(true);
    const res = await run();
    const ok = applyBets(res);
    setActionError(ok ? null : (res.error ?? null));
    setBusy(false);
    return ok;
  };

  let body: ReactNode;
  if (!ready) {
    body = null;
  } else if (!user) {
    body = linkedId ? (
      <Alert
        severity="info"
        action={
          <Button color="inherit" size="small" onClick={openLogin}>
            Log in
          </Button>
        }
      >
        Someone shared a bet with you. Log in to see it, and to accept it or counter.
      </Alert>
    ) : (
      <Alert severity="info">
        Log in with the button at the top of the page to see your FAAB, open bets, and place your own.
      </Alert>
    );
  } else {
    const all = bets ?? [];
    const isCommissioner = user.manager === COMMISSIONER;
    const { balance, playMoney } = faabFor(user.manager);
    const onTheLine = faabOnTheLine(all, user.manager);
    const available = balance - onTheLine;
    const net = settledNet(all, user.manager);

    const open = all.filter((b) => b.status === "open" || b.status === "countered");
    const matched = all.filter((b) => b.status === "matched");
    const settled = all.filter((b) => b.status === "settled");
    const linked = linkedId ? all.find((b) => b.id === linkedId) : undefined;

    body = (
      <Stack spacing={2.5}>
        <Card variant="outlined" sx={{ p: { xs: 2.5, md: 3 } }}>
          <Typography variant="subtitle2" color="textSecondary">
            {user.manager}&rsquo;s FAAB
          </Typography>
          <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2, mt: 1 }}>
            <Stat label="FAAB" value={`$${balance}`} hint={`Updated ${FAAB_UPDATED}`} />
            <Stat label="On the line" value={`$${onTheLine}`} hint="In open and matched bets" />
            <Stat label="Available to bet" value={`$${available}`} />
            <Stat label="Settled bets" value={`${sign(net)}`} hint="Net FAAB won or lost" />
          </Stack>
        </Card>

        {playMoney && (
          <Alert severity="info">
            You don&rsquo;t actually have any FAAB, but here&rsquo;s some cause this is just a test.
          </Alert>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {linkedId && bets && (!linked || linked.status === "cancelled") && (
          <Alert severity="warning">
            {linked ? "That bet was withdrawn." : "That bet isn't here. The link may be wrong."}
          </Alert>
        )}

        <Section
          title={`Open bets${open.length ? ` (${open.length})` : ""}`}
          subtitle="Think they're wrong? Accept a bet to take the other side, or counter with your own number. Only two managers can be in a bet."
        >
          {open.length === 0 ? (
            <Typography color="textSecondary">No open bets right now. Place one below.</Typography>
          ) : (
            <Stack spacing={2} divider={<Divider flexItem />}>
              {open.map((b) => (
                <OpenBetRow
                  key={b.id}
                  bet={b}
                  me={user.manager}
                  isCommissioner={isCommissioner}
                  available={available}
                  busy={busy}
                  act={act}
                  highlight={b.id === linkedId}
                />
              ))}
            </Stack>
          )}
        </Section>

        <Section
          title="Place a bet"
          subtitle="A matchup, a spread, a team's score, the week's top score, or the season's races. Someone else has to take the other side, for the same FAAB. It settles itself from the final scores."
        >
          <PlaceBet week={week} results={results} available={available} busy={busy} act={act} />
        </Section>

        <Section
          title="Live bets"
          subtitle="Matched and waiting on the result. They settle themselves after Tuesday's stat corrections; a game closer than a point waits for Yahoo's final score."
        >
          {matched.length === 0 ? (
            <Typography color="textSecondary">Nothing locked in yet.</Typography>
          ) : (
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              {matched.map((b) => (
                <Stack
                  key={b.id}
                  id={betAnchor(b.id)}
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  sx={{
                    alignItems: { sm: "center" },
                    justifyContent: "space-between",
                    ...(b.id === linkedId ? HIGHLIGHT : {}),
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>
                      {b.bettor}: {sidesOf(b).bettor}
                    </Typography>
                    <Typography sx={{ fontWeight: 600 }}>
                      {b.taker}: {sidesOf(b).taker}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {betHeading(b)} · {b.amount} FAAB each way
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    {isCommissioner && (
                      <>
                        {(["bettor", "taker"] as const).map((o) => (
                          <Button
                            key={o}
                            size="small"
                            variant="outlined"
                            disabled={busy}
                            onClick={() => act(() => settleBet(b.id, o))}
                          >
                            {o === "bettor" ? b.bettor : b.taker} won
                          </Button>
                        ))}
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={busy}
                          onClick={() => act(() => settleBet(b.id, "push"))}
                        >
                          Push
                        </Button>
                        <Button size="small" color="inherit" disabled={busy} onClick={() => act(() => cancelBet(b.id))}>
                          Void
                        </Button>
                      </>
                    )}
                    <Permalink tab="sportsbook" anchor={betAnchor(b.id)} label="this bet" share={false} />
                  </Stack>
                </Stack>
              ))}
            </Stack>
          )}
        </Section>

        <Section title="Leaderboard" subtitle="Net FAAB won and lost on settled bets.">
          <Leaderboard bets={all} me={user.manager} />
        </Section>

        {settled.length > 0 && (
          <Section
            title="Settled"
            subtitle="Paid out from the final scores. A push landed right on its line: nobody paid."
          >
            <Stack spacing={1} sx={{ mt: 1 }}>
              {settled.map((b) => (
                <Stack
                  key={b.id}
                  id={betAnchor(b.id)}
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center", flexWrap: "wrap", ...(b.id === linkedId ? HIGHLIGHT : {}) }}
                  useFlexGap
                >
                  <Chip
                    size="small"
                    color={isPush(b) ? "default" : "primary"}
                    label={isPush(b) ? "Push" : `${b.winner} +${b.amount}`}
                  />
                  <Typography variant="body2">
                    {betHeading(b)}: {betLine(b)}
                  </Typography>
                  <Permalink tab="sportsbook" anchor={betAnchor(b.id)} label="this bet" share={false} />
                </Stack>
              ))}
            </Stack>
          </Section>
        )}
      </Stack>
    );
  }

  return (
    <Box component="section" id="sportsbook" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          SportsBook
        </Typography>
        <Typography color="textSecondary" sx={{ mb: 3 }}>
          Side bets on matchups, scores and the season&rsquo;s races, paid in FAAB. Every bet is one manager against
          another: whatever one wins, the other loses. They settle themselves from the final scores, and the{" "}
          {COMMISSIONER_TITLE} moves the FAAB in Yahoo.
        </Typography>
        {body}
        <FaabBalances />
      </Container>
    </Box>
  );
}
