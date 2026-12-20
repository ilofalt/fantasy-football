"use client";

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AddReactionOutlinedIcon from "@mui/icons-material/AddReactionOutlined";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import SendIcon from "@mui/icons-material/Send";
import ManagerAvatar from "@/components/ManagerAvatar";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { describeTarget, MAX_CHAT_TEXT, REACTIONS, reactionLine, reactionOf, type ChatMessage, type ChatTarget, type ChatTargetInput } from "@/lib/beta/chat";
import { useBeta } from "./BetaContext";
import { useOpenMatchup } from "./Matchups";
import { bodyText, Empty } from "./ui";

// The league chat, and the React button that sits on trades, pickups and lineups. A reaction posts a
// line to the chat ("Daniel laughed at Nicholas starting Justin Tucker") with the comment under it.

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function dayLabel(t: number): string {
  const d = new Date(t);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

/** Everyone's reactions and comments on one thing, oldest first. */
function useReactionsTo(key: string | undefined) {
  const { chat } = useBeta();
  return useMemo(() => (key ? chat.filter((m) => m.target?.key === key) : []), [chat, key]);
}

/** "😂 2 🔥 1": the reactions so far, most first. */
function tally(messages: ChatMessage[]) {
  const counts = new Map<string, number>();
  for (const m of messages) if (m.reaction) counts.set(m.reaction, (counts.get(m.reaction) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ emoji: reactionOf(id)?.emoji ?? "", n }));
}

/**
 * The React button: what the league has said so far (emoji counts and comment count), and a tap to add
 * your own reaction and comment. `compact` is the icon-only version for tight rows (matchup lineups).
 */
export function ReactButton({ target, compact }: { target: ChatTargetInput; compact?: boolean }) {
  const { state, me } = useBeta();
  const [open, setOpen] = useState(false);
  const described = state ? describeTarget(state, target) : null;
  const said = useReactionsTo(described?.key);
  if (!described || !me) return null;
  const counts = tally(said);
  const comments = said.filter((m) => m.text).length;
  const summary = counts.map((c) => `${c.emoji}${c.n > 1 ? c.n : ""}`).join(" ");
  const aria = `React to ${described.label}${said.length ? ` (${said.length} so far)` : ""}`;
  return (
    <>
      {compact ? (
        <Tooltip title="React">
          <ButtonBase
            aria-label={aria}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(true);
            }}
            sx={{ flexShrink: 0, borderRadius: 3, px: 0.5, py: 0.25, gap: 0.25, color: "text.secondary", fontSize: "0.75rem", "&:hover": { bgcolor: "action.hover" } }}
          >
            {summary ? <span>{summary}</span> : <AddReactionOutlinedIcon sx={{ fontSize: 17 }} />}
          </ButtonBase>
        </Tooltip>
      ) : (
        <Button
          size="small"
          variant="text"
          color="inherit"
          aria-label={aria}
          startIcon={summary ? undefined : <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />}
          onClick={() => setOpen(true)}
          sx={{ color: "text.secondary", minWidth: 0, px: 1, textTransform: "none", fontSize: { xs: "0.75rem", sm: "0.8125rem" } }}
        >
          {summary ? `${summary}${comments ? ` · ${comments} 💬` : ""}` : "React"}
        </Button>
      )}
      {open && <ReactDialog target={target} described={described} said={said} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReactDialog({ target, described, said, onClose }: { target: ChatTargetInput; described: ChatTarget; said: ChatMessage[]; onClose: () => void }) {
  const { me, postChat } = useBeta();
  const [reaction, setReaction] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = reaction || text.trim() ? reactionLine(me ?? "You", reaction ?? undefined, described.label) : null;

  async function send() {
    setSending(true);
    setError(null);
    const err = await postChat({ reaction: reaction ?? undefined, text: text.trim(), target });
    setSending(false);
    if (err) setError(err);
    else onClose();
  }

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="react-title">
      <DialogTitle id="react-title" sx={{ pr: 6, pb: 1, fontSize: "1.05rem" }}>
        React to {described.label}
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Box role="radiogroup" aria-label="Reaction" sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.5, mb: 1.5 }}>
          {REACTIONS.map((r) => {
            const on = reaction === r.id;
            return (
              <Tooltip key={r.id} title={r.label}>
                <ButtonBase
                  role="radio"
                  aria-checked={on}
                  aria-label={r.label}
                  onClick={() => setReaction(on ? null : r.id)}
                  sx={{
                    fontSize: { xs: "1.5rem", sm: "1.65rem" },
                    lineHeight: 1,
                    aspectRatio: "1",
                    borderRadius: 2,
                    border: 2,
                    borderColor: on ? "primary.main" : "transparent",
                    bgcolor: on ? "action.selected" : "action.hover",
                    transform: on ? "scale(1.06)" : "none",
                    transition: "transform 120ms",
                  }}
                >
                  {r.emoji}
                </ButtonBase>
              </Tooltip>
            );
          })}
        </Box>
        <TextField
          fullWidth
          multiline
          minRows={2}
          maxRows={5}
          size="small"
          label="Comment (optional)"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, MAX_CHAT_TEXT))}
          slotProps={{ htmlInput: { maxLength: MAX_CHAT_TEXT } }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, minHeight: "1.4em", fontSize: bodyText }}>
          {preview ? (
            <>
              Posts to the league chat: <strong>{preview}</strong>
            </>
          ) : (
            "Pick a reaction, write a comment, or both. It posts to the league chat."
          )}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 1, py: 0 }}>
            {error}
          </Alert>
        )}
        {said.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em", color: "text.secondary", mb: 0.5 }}>
              What the league said
            </Typography>
            <Stack spacing={0.75} sx={{ maxHeight: 220, overflowY: "auto" }}>
              {said.map((m) => (
                <Stack key={m.id} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                  <ManagerAvatar name={m.manager} size={24} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontSize: bodyText }}>
                      <strong>{m.manager}</strong> {reactionOf(m.reaction)?.emoji ?? ""}
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75 }}>
                        {dayLabel(m.at)} {time(m.at)}
                      </Typography>
                    </Typography>
                    {m.text && (
                      <Typography variant="body2" sx={{ fontSize: bodyText, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {m.text}
                      </Typography>
                    )}
                  </Box>
                </Stack>
              ))}
            </Stack>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={sending || (!reaction && !text.trim())} onClick={send}>
          Post
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

/** Where a reaction's subject lives: the Trades page, the Activity page, or the matchup it was in. */
function TargetLink({ target, children }: { target: ChatTarget; children: ReactNode }) {
  const { state } = useBeta();
  const openMatchup = useOpenMatchup();
  if (target.kind === "lineup") {
    const game = target.week && target.manager ? state?.matchups[String(target.week)]?.find((g) => g[0] === target.manager || g[1] === target.manager) : undefined;
    if (!game) return <>{children}</>;
    const [a, b] = game[0] === target.manager ? [game[1], game[0]] : [game[0], game[1]];
    return (
      <Link component="button" color="inherit" underline="hover" onClick={() => openMatchup(target.week!, a, b)} sx={{ font: "inherit", textAlign: "left", verticalAlign: "baseline" }}>
        {children}
      </Link>
    );
  }
  return (
    <Link href={target.kind === "trade" ? "#trades" : "#activity"} color="inherit" underline="hover">
      {children}
    </Link>
  );
}

function Message({ m, mine, canDelete, first }: { m: ChatMessage; mine: boolean; canDelete: boolean; first: boolean }) {
  const { deleteChat } = useBeta();
  const r = reactionOf(m.reaction);
  return (
    <Stack
      direction="row"
      spacing={1.25}
      sx={{ alignItems: "flex-start", px: { xs: 0.5, sm: 1 }, pt: first ? 1 : 0.25, pb: 0.25, "&:hover .chat-delete": { opacity: 1 } }}
    >
      <Box sx={{ width: 34, flexShrink: 0 }}>{first && <ManagerAvatar name={m.manager} size={34} />}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {first && (
          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: bodyText }}>
            {m.manager}
            <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75, fontWeight: 400 }}>
              {time(m.at)}
            </Typography>
          </Typography>
        )}
        {m.target && (
          <Box
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              mt: 0.25,
              px: 1.25,
              py: 0.5,
              borderRadius: 2,
              bgcolor: mine ? "action.selected" : "action.hover",
              borderLeft: 3,
              borderColor: "secondary.main",
              maxWidth: "100%",
            }}
          >
            {r && (
              <Box component="span" sx={{ fontSize: "1.25rem", lineHeight: 1 }} aria-hidden>
                {r.emoji}
              </Box>
            )}
            <Typography variant="body2" sx={{ fontSize: bodyText, fontWeight: 600, overflowWrap: "anywhere" }}>
              <TargetLink target={m.target}>{reactionLine(m.manager, m.reaction, m.target.label)}</TargetLink>
            </Typography>
          </Box>
        )}
        {m.text && (
          <Typography variant="body2" sx={{ fontSize: { xs: "0.875rem", sm: "0.9375rem" }, whiteSpace: "pre-wrap", overflowWrap: "anywhere", mt: m.target ? 0.5 : 0 }}>
            {m.text}
          </Typography>
        )}
      </Box>
      {canDelete && (
        <IconButton
          className="chat-delete"
          size="small"
          aria-label="Delete message"
          onClick={() => window.confirm("Delete this message for everyone?") && deleteChat(m.id).then((err) => err && window.alert(err))}
          sx={{ opacity: { xs: 0.45, sm: 0 }, transition: "opacity 120ms", "&:focus-visible": { opacity: 1 } }}
        >
          <DeleteOutlineIcon sx={{ fontSize: 18 }} />
        </IconButton>
      )}
    </Stack>
  );
}

/** Same sender within 5 minutes reads as one block (no repeated name and avatar). */
const GROUP_MS = 5 * 60_000;

export default function BetaChat() {
  const { me, commissioner, chat, chatLoaded, postChat, markChatRead } = useBeta();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  // Open at the newest message; follow new ones if you're already near the bottom (or just posted).
  useLayoutEffect(() => {
    if (!chatLoaded || !chat.length) return;
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
    const mineLast = chat[chat.length - 1].manager === me;
    if (seen.current === 0 || nearBottom || mineLast) end.current?.scrollIntoView({ block: "end" });
    seen.current = chat.length;
  }, [chat, chatLoaded, me]);

  // Reading it here clears the badge.
  useEffect(() => {
    if (document.visibilityState === "visible") markChatRead();
    const onVis = () => document.visibilityState === "visible" && markChatRead();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [markChatRead]);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    const err = await postChat({ text: body });
    setSending(false);
    if (err) setError(err);
    else setText("");
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    // Enter sends on a keyboard; Shift+Enter is a new line. Phones use the send button.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      send();
    }
  }

  return (
    <Box>
      {!chatLoaded ? null : chat.length === 0 ? (
        <Empty>No messages yet. Say something, or hit React on a trade, a pickup or someone&apos;s lineup.</Empty>
      ) : (
        <Box role="log" aria-label="League chat" aria-live="polite">
          {chat.map((m, i) => {
            const prev = chat[i - 1];
            const newDay = !prev || new Date(prev.at).toDateString() !== new Date(m.at).toDateString();
            const first = newDay || !prev || prev.manager !== m.manager || m.at - prev.at > GROUP_MS || !!m.target !== !!prev.target;
            return (
              <Fragment key={m.id}>
                {newDay && (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: "block", textAlign: "center", fontWeight: 700, my: 1.5, textTransform: "uppercase", letterSpacing: "0.04em", fontSize: "0.7rem" }}
                  >
                    {dayLabel(m.at)}
                  </Typography>
                )}
                <Message m={m} mine={m.manager === me} canDelete={m.manager === me || commissioner} first={first} />
              </Fragment>
            );
          })}
        </Box>
      )}
      <div ref={end} />

      {/* The box to type in stays at the bottom of the screen, above the phone's tab bar. */}
      <Box
        sx={{
          position: "sticky",
          bottom: { xs: "calc(60px + max(env(safe-area-inset-bottom), 10px))", sm: 0 },
          "@media (display-mode: standalone) and (max-width: 599.95px)": { bottom: "calc(60px + max(env(safe-area-inset-bottom), 24px))" },
          zIndex: 2,
          bgcolor: "background.default",
          pt: 1,
          pb: { xs: 1, sm: 2 },
          mt: 1,
        }}
      >
        {error && (
          <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 1, py: 0 }}>
            {error}
          </Alert>
        )}
        <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end" }}>
          <TextField
            fullWidth
            multiline
            maxRows={4}
            size="small"
            placeholder="Message the league"
            aria-label="Message the league"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX_CHAT_TEXT))}
            onKeyDown={onKey}
            slotProps={{ htmlInput: { maxLength: MAX_CHAT_TEXT } }}
            sx={{ "& .MuiInputBase-root": { borderRadius: 3, bgcolor: "background.paper" } }}
          />
          <IconButton color="primary" aria-label="Send" disabled={sending || !text.trim()} onClick={send} sx={{ mb: 0.25 }}>
            <SendIcon />
          </IconButton>
        </Stack>
      </Box>
    </Box>
  );
}
