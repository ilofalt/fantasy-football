"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { COMMISSIONER } from "@/content/managers";
import { deleteSuggestion, fetchSuggestions, submitSuggestion } from "@/lib/suggestions/client";
import { MAX_SUGGESTION_LENGTH, type Suggestion } from "@/lib/suggestions/types";
import { useAuth } from "./AuthProvider";

const when = (ms: number) =>
  new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Inbox() {
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchSuggestions().then((res) => (res.error !== undefined ? setError(res.error) : setItems(res.suggestions)));
  }, []);

  async function remove(id: string) {
    setBusy(true);
    const res = await deleteSuggestion(id);
    setBusy(false);
    if (res.error !== undefined) setError(res.error);
    else setItems(res.suggestions);
  }

  return (
    <Card variant="outlined" sx={{ p: { xs: 2.5, md: 3 } }}>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
        Inbox{items?.length ? ` (${items.length})` : ""}
      </Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
        Only you can see these.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {items && items.length === 0 && <Typography color="textSecondary">The box is empty.</Typography>}
      {items && items.length > 0 && (
        <Stack spacing={2} sx={{ mt: 1 }}>
          {items.map((s) => (
            <Box key={s.id} sx={{ borderTop: 1, borderColor: "divider", pt: 2 }}>
              <Typography variant="caption" color="textSecondary">
                {s.from} · {when(s.createdAt)}
              </Typography>
              <Typography sx={{ whiteSpace: "pre-wrap", my: 0.5 }}>{s.text}</Typography>
              <Button size="small" color="inherit" disabled={busy} onClick={() => remove(s.id)}>
                Delete
              </Button>
            </Box>
          ))}
        </Stack>
      )}
    </Card>
  );
}

export default function SuggestionBox() {
  const { user, ready, openLogin } = useAuth();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  async function submit() {
    setBusy(true);
    const res = await submitSuggestion(text);
    setBusy(false);
    if (res.error !== undefined) {
      setStatus({ ok: false, message: res.error });
    } else {
      setText("");
      setStatus({ ok: true, message: "Thanks! Your suggestion is in the box." });
    }
  }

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
        Log in to drop a suggestion in the box.
      </Alert>
    );
  } else if (user) {
    const trimmed = text.trim();
    body = (
      <Stack spacing={2.5}>
        <Card variant="outlined" sx={{ p: { xs: 2.5, md: 3 } }}>
          <Stack spacing={2}>
            {/* The label sits above the box rather than floating into its outline: on some phones the
                gap left in the outline came out narrower than the label, and the line ran through it. */}
            <Box>
              <Typography
                component="label"
                htmlFor="suggestion-text"
                variant="body2"
                sx={{ display: "block", fontWeight: 600, mb: 0.75 }}
              >
                Your suggestion
              </Typography>
              <TextField
                id="suggestion-text"
                placeholder="Rule change, site idea, complaint…"
                multiline
                minRows={4}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setStatus(null);
                }}
                slotProps={{ htmlInput: { maxLength: MAX_SUGGESTION_LENGTH } }}
                helperText={`${text.length}/${MAX_SUGGESTION_LENGTH}`}
                fullWidth
              />
            </Box>
            {status && <Alert severity={status.ok ? "success" : "error"}>{status.message}</Alert>}
            <Box>
              <Button variant="contained" disabled={!trimmed || busy} onClick={submit}>
                Submit
              </Button>
            </Box>
          </Stack>
        </Card>
        {user.manager === COMMISSIONER && <Inbox />}
      </Stack>
    );
  }

  return (
    <Box component="section" id="suggestions" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          Suggestion Box
        </Typography>
        <Typography color="textSecondary" sx={{ mb: 3 }}>
          Rule changes, site ideas, complaints about the commissioner. Only the commissioner reads them, signed with
          your name.
        </Typography>
        {body}
      </Container>
    </Box>
  );
}
