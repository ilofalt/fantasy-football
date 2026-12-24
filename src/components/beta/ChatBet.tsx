"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CasinoOutlinedIcon from "@mui/icons-material/CasinoOutlined";
import { faabFor } from "@/content/faab";
import { acceptBet } from "@/lib/bets/client";
import { betHeading, sidesOf } from "@/lib/bets/kinds";
import { applyBets, useBets } from "@/lib/bets/store";
import { faabOnTheLine, isPush } from "@/lib/bets/types";
import { useBeta } from "./BetaContext";

// A side bet as the server posted it in the league chat when it was placed: what it's on, and a Take it
// button for anyone but the bettor while it's open. Taking it here is the same as accepting it in the
// SportsBook, for the amount on the card. The card follows the bet as it's taken, countered or settled.

const bodyText = { xs: "0.875rem", sm: "0.9375rem" };

export default function ChatBet({ id }: { id: string }) {
  const { me } = useBeta();
  const { bets } = useBets(!!me);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bet = bets?.find((b) => b.id === id);

  const frame = {
    mt: 0.5,
    px: 1.5,
    py: 1.25,
    borderRadius: 2,
    border: 1,
    borderColor: "divider",
    borderLeft: 3,
    borderLeftColor: "secondary.main",
    bgcolor: "background.paper",
    maxWidth: 520,
  } as const;
  const link = (
    <Link href={`#sportsbook/bet-${id}`} variant="body2" sx={{ fontSize: "0.8125rem" }}>
      Open in the SportsBook
    </Link>
  );

  if (!bets)
    return (
      <Box sx={frame}>
        <Typography variant="body2" color="text.secondary">
          Loading the bet…
        </Typography>
      </Box>
    );
  if (!bet)
    return (
      <Box sx={frame}>
        <Typography variant="body2" color="text.secondary">
          That bet isn&rsquo;t in the SportsBook anymore.
        </Typography>
      </Box>
    );

  const sides = sidesOf(bet);
  const available = me ? faabFor(me).balance - faabOnTheLine(bets, me) : 0;
  const canTake = !!me && bet.status === "open" && bet.bettor !== me;
  const short = bet.amount > available;

  const take = async () => {
    setBusy(true);
    const res = await acceptBet(bet.id, bet.amount);
    setBusy(false);
    if (applyBets(res)) setConfirming(false);
    else setError(res.error ?? "Couldn't take the bet.");
  };

  let status: string | null = null;
  if (bet.status === "open" && bet.bettor === me) status = "Waiting for someone to take it.";
  else if (bet.status === "open" && !me) status = "Open: waiting for a taker.";
  else if (bet.status === "countered") status = `${bet.taker} countered at ${bet.amount} FAAB. It's between them now.`;
  else if (bet.status === "matched") status = `${bet.taker} took it: ${sides.taker}.`;
  else if (bet.status === "settled")
    status = isPush(bet) ? "Push: it landed on the line, so nobody paid." : `${bet.winner} won ${bet.amount} FAAB.`;
  else if (bet.status === "cancelled") status = "Called off.";

  return (
    <Box sx={frame} aria-label={`Side bet: ${bet.bettor} bets ${bet.amount} FAAB that ${sides.bettor}`}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <CasinoOutlinedIcon sx={{ fontSize: 18, color: "secondary.main" }} aria-hidden />
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: "0.04em" }}>
          {betHeading(bet).toUpperCase()} · {bet.amount} FAAB
        </Typography>
      </Stack>
      <Typography sx={{ fontSize: bodyText, fontWeight: 700, mt: 0.5, overflowWrap: "anywhere" }}>
        {sides.bettor}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ fontSize: "0.8125rem" }}>
        {bet.bettor} bets {bet.amount} FAAB on it. Whoever takes it is betting that {sides.taker}.
      </Typography>

      {canTake && !confirming && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 1, flexWrap: "wrap" }} useFlexGap>
          <Button variant="contained" size="small" onClick={() => setConfirming(true)} disabled={busy}>
            Take it
          </Button>
          {link}
        </Stack>
      )}
      {canTake && confirming && (
        <Box sx={{ mt: 1 }}>
          <Typography variant="body2" sx={{ fontSize: "0.8125rem", mb: 0.75 }}>
            Bet {bet.amount} FAAB that <strong>{sides.taker}</strong>?{" "}
            {short ? `You only have ${available} FAAB available.` : `It's yours to lose: ${available} available.`}
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button variant="contained" size="small" onClick={take} disabled={busy || short}>
              {busy ? "Taking…" : "Take the bet"}
            </Button>
            <Button
              size="small"
              color="inherit"
              onClick={() => {
                setConfirming(false);
                setError(null);
              }}
              disabled={busy}
            >
              Cancel
            </Button>
          </Stack>
        </Box>
      )}
      {status && (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 0.75, flexWrap: "wrap" }} useFlexGap>
          <Typography variant="body2" sx={{ fontSize: "0.8125rem", fontWeight: 600 }}>
            {status}
          </Typography>
          {link}
        </Stack>
      )}
      {error && (
        <Typography variant="body2" color="error" sx={{ fontSize: "0.8125rem", mt: 0.5 }}>
          {error}
        </Typography>
      )}
    </Box>
  );
}
