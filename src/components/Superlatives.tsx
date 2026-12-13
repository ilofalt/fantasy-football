"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Container from "@mui/material/Container";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { COMMISSIONER } from "@/content/managers";
import { SUPERLATIVES, candidatesFor, type Candidate, type Superlative } from "@/content/superlatives";
import { castVote, fetchSuperlatives, setRevealed, type SuperlativesResponse } from "@/lib/superlatives/client";
import type { SuperlativesState } from "@/lib/superlatives/types";
import { useAuth } from "./AuthProvider";

const display = "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif";

/** Vote counts for one award, most votes first. */
function Results({ counts, candidates }: { counts: Record<string, number>; candidates: Candidate[] }) {
  const labelOf = (value: string) => candidates.find((c) => c.value === value)?.label ?? value;
  const rows = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (rows.length === 0) return <Typography color="text.secondary">No votes yet.</Typography>;
  const top = rows[0][1];
  return (
    <Stack spacing={0.5}>
      {rows.map(([manager, n]) => (
        <Typography key={manager} sx={{ fontWeight: n === top ? 700 : 400 }}>
          {n === top ? "🏆 " : ""}
          {labelOf(manager)}: {n} {n === 1 ? "vote" : "votes"}
        </Typography>
      ))}
    </Stack>
  );
}

function AwardCard({
  award,
  me,
  state,
  busy,
  onVote,
}: {
  award: Superlative;
  me: string;
  state: SuperlativesState;
  busy: boolean;
  onVote: (award: string, pick: string | null) => void;
}) {
  const counts = state.tallies?.[award.id] ?? {};
  const candidates = candidatesFor(award);
  return (
    <Card variant="outlined" id={`award-${award.id}`} sx={{ p: { xs: 2.5, md: 3 } }}>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
        {award.title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {award.blurb}
      </Typography>
      {state.revealed ? (
        <Results counts={counts} candidates={candidates} />
      ) : (
        <TextField
          select
          label="Your vote"
          value={state.myPicks[award.id] ?? ""}
          onChange={(e) => onVote(award.id, e.target.value || null)}
          disabled={busy}
          fullWidth
        >
          <MenuItem value="">
            <em>No vote</em>
          </MenuItem>
          {candidates
            .filter((c) => !c.involves.includes(me))
            .map((c) => (
              <MenuItem key={c.value} value={c.value} sx={{ whiteSpace: "normal" }}>
                {c.label}
              </MenuItem>
            ))}
        </TextField>
      )}
      {!state.revealed && state.tallies && (
        <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
          <Typography variant="caption" color="text.secondary">
            Running tally (only you can see this)
          </Typography>
          <Results counts={counts} candidates={candidates} />
        </Box>
      )}
    </Card>
  );
}

export default function Superlatives() {
  const { user, ready, openLogin } = useAuth();
  const [state, setState] = useState<SuperlativesState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (res: SuperlativesResponse) => {
    if (res.error !== undefined) setError(res.error);
    else {
      setError(null);
      setState(res);
    }
  };

  const manager = user?.manager;
  useEffect(() => {
    if (manager) fetchSuperlatives().then(apply);
  }, [manager]);

  const act = async (run: () => Promise<SuperlativesResponse>) => {
    setBusy(true);
    apply(await run());
    setBusy(false);
  };

  let body = null;
  if (ready && !user) {
    body = (
      <Alert
        severity="info"
        action={
          <Button color="inherit" size="small" onClick={openLogin}>
            Log in
          </Button>
        }
      >
        Log in to vote on this season&rsquo;s superlatives.
      </Alert>
    );
  } else if (user) {
    const isCommissioner = user.manager === COMMISSIONER;
    const myCount = state ? Object.keys(state.myPicks).length : 0;
    body = (
      <Stack spacing={2.5}>
        {error && <Alert severity="error">{error}</Alert>}
        {state && (
          <Alert severity={state.revealed ? "success" : "info"}>
            {state.revealed
              ? "The results are in. Voting is closed."
              : `You've voted on ${myCount} of ${SUPERLATIVES.length} awards. Ballots are secret, and you can change your votes until the commissioner reveals the results. ` +
                `Voted so far (${state.voted.length}): ${state.voted.length ? state.voted.join(", ") : "nobody yet"}.`}
          </Alert>
        )}
        {state && isCommissioner && (
          <Box>
            <Button
              variant={state.revealed ? "outlined" : "contained"}
              disabled={busy}
              onClick={() => act(() => setRevealed(!state.revealed))}
            >
              {state.revealed ? "Hide results and reopen voting" : "Reveal results to everyone"}
            </Button>
          </Box>
        )}
        {state &&
          SUPERLATIVES.map((award) => (
            <AwardCard
              key={award.id}
              award={award}
              me={user.manager}
              state={state}
              busy={busy}
              onVote={(id, pick) => act(() => castVote(id, pick))}
            />
          ))}
      </Stack>
    );
  }

  return (
    <Box component="section" id="superlatives" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h4" component="h2" sx={{ fontWeight: 700, fontFamily: display, textTransform: "uppercase" }}>
          Superlatives
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          The league votes on this season&rsquo;s awards. One vote per award, and no voting for yourself.
        </Typography>
        {body}
      </Container>
    </Box>
  );
}
