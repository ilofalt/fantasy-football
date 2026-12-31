"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import AvatarGroup from "@mui/material/AvatarGroup";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CloseIcon from "@mui/icons-material/Close";
import ManagerAvatar from "@/components/ManagerAvatar";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { MAX_CHAT_TEXT, MAX_POLL_OPTION, MAX_POLL_OPTIONS, type ChatMessage } from "@/lib/beta/chat";
import { useBeta } from "./BetaContext";
import { bodyText } from "./ui";

// Polls in the league chat (lambda/auth/beta-chat.ts): a question with 2 to 6 choices, started by the commissioner.
// Anyone can vote, change their vote or take it back (tap their choice again) until he closes it. Everyone sees who
// voted for what. Loaded only when a poll is in the chat or he starts one.

/** A poll in the chat: its question, each choice with how many voted for it and who, and your vote. */
export function PollCard({ m }: { m: ChatMessage }) {
  const { me, commissioner, votePoll, closePoll } = useBeta();
  const [error, setError] = useState<string | null>(null);
  const poll = m.poll!;
  const voters = Object.entries(poll.votes);
  const total = voters.length;
  const mine = me ? poll.votes[me] : undefined;
  const closed = !!poll.closedAt;
  const canVote = !!me && !closed && !m.pending;
  const canClose = !closed && commissioner;
  const top = Math.max(0, ...poll.options.map((_, i) => voters.filter(([, v]) => v === i).length));
  const vote = async (i: number) => {
    setError(await votePoll(m.id, mine === i ? null : i));
  };
  return (
    <Box
      data-poll={m.id}
      sx={{
        mt: 0.5,
        p: { xs: 1, sm: 1.25 },
        borderRadius: 2,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        maxWidth: 520,
      }}
    >
      <Typography sx={{ fontWeight: 700, fontSize: bodyText, overflowWrap: "anywhere", mb: 0.75 }}>
        📊 {m.text}
      </Typography>
      <Stack spacing={0.75} role="group" aria-label="Choices">
        {poll.options.map((option, i) => {
          const who = voters.filter(([, v]) => v === i).map(([name]) => name);
          const share = total ? who.length / total : 0;
          const picked = mine === i;
          const leading = closed && who.length > 0 && who.length === top;
          return (
            <ButtonBase
              key={option}
              disabled={!canVote}
              onClick={() => vote(i)}
              aria-label={`${option}: ${who.length} vote${who.length === 1 ? "" : "s"}${picked ? ", your vote" : ""}`}
              aria-pressed={picked}
              sx={{
                position: "relative",
                overflow: "hidden",
                justifyContent: "flex-start",
                width: "100%",
                minHeight: 40,
                px: 1.25,
                py: 0.5,
                borderRadius: 1.5,
                border: 1,
                borderColor: picked ? "primary.main" : "divider",
                textAlign: "left",
              }}
            >
              <Box
                aria-hidden
                sx={{
                  position: "absolute",
                  inset: 0,
                  width: `${Math.round(share * 100)}%`,
                  bgcolor: picked || leading ? "primary.main" : "action.selected",
                  opacity: picked || leading ? 0.18 : 1,
                  transition: "width 300ms ease",
                }}
              />
              <Stack direction="row" spacing={1} sx={{ position: "relative", alignItems: "center", width: "100%" }}>
                {picked && <CheckCircleIcon color="primary" sx={{ fontSize: 18 }} />}
                <Typography
                  sx={{ flex: 1, fontSize: bodyText, fontWeight: picked ? 700 : 500, overflowWrap: "anywhere" }}
                >
                  {option}
                </Typography>
                {who.length > 0 && (
                  <AvatarGroup
                    max={4}
                    sx={{ "& .MuiAvatar-root": { width: 22, height: 22, fontSize: "0.7rem", borderWidth: 1 } }}
                  >
                    {who.map((name) => (
                      <ManagerAvatar key={name} name={name} size={22} />
                    ))}
                  </AvatarGroup>
                )}
                <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 34, textAlign: "right" }}>
                  {total ? `${Math.round(share * 100)}%` : ""}
                </Typography>
              </Stack>
            </ButtonBase>
          );
        })}
      </Stack>
      <Stack direction="row" spacing={1} sx={{ mt: 0.75, alignItems: "center", flexWrap: "wrap" }}>
        <Typography variant="caption" color="textSecondary" sx={{ flex: 1 }}>
          {total} vote{total === 1 ? "" : "s"}
          {closed
            ? " · Closed"
            : canVote
              ? mine === undefined
                ? " · Tap a choice to vote"
                : " · Tap yours again to take it back"
              : ""}
        </Typography>
        {canClose && (
          <Button size="small" onClick={async () => setError(await closePoll(m.id))}>
            Close poll
          </Button>
        )}
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mt: 0.5 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
    </Box>
  );
}

/** The commissioner starting a poll: a question and 2 to 6 choices, posted to the league chat. */
export function PollDialog({ onClose }: { onClose: () => void }) {
  const { postChat } = useBeta();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const ready = !!question.trim() && filled.length >= 2;
  const set = (i: number, v: string) => setOptions((o) => o.map((x, j) => (j === i ? v.slice(0, MAX_POLL_OPTION) : x)));
  async function post() {
    setBusy(true);
    const err = await postChat({ text: question.trim(), poll: { options: filled } });
    setBusy(false);
    if (err) setError(err);
    else onClose();
  }
  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="poll-title">
      <DialogTitle id="poll-title">Start a poll</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <TextField
            autoFocus
            label="Question"
            value={question}
            onChange={(e) => setQuestion(e.target.value.slice(0, MAX_CHAT_TEXT))}
            multiline
            maxRows={3}
          />
          {options.map((o, i) => (
            <Stack key={i} direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
              <TextField
                fullWidth
                size="small"
                label={`Choice ${i + 1}`}
                value={o}
                onChange={(e) => set(i, e.target.value)}
              />
              {options.length > 2 && (
                <IconButton
                  aria-label={`Remove choice ${i + 1}`}
                  onClick={() => setOptions((x) => x.filter((_, j) => j !== i))}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
          {options.length < MAX_POLL_OPTIONS && (
            <Button
              startIcon={<AddIcon />}
              onClick={() => setOptions((x) => [...x, ""])}
              sx={{ alignSelf: "flex-start" }}
            >
              Add a choice
            </Button>
          )}
          <Typography variant="body2" color="textSecondary">
            Everyone gets a notification. Anyone can vote and change their vote until you close it, and everyone sees
            who voted for what.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!ready || busy} onClick={post}>
          Post poll
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
