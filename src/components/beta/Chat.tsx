"use client";

import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import AddReactionOutlinedIcon from "@mui/icons-material/AddReactionOutlined";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import PollOutlinedIcon from "@mui/icons-material/PollOutlined";
import SendIcon from "@mui/icons-material/Send";
import ManagerAvatar from "@/components/ManagerAvatar";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { useRecap } from "@/components/WeeklyRecap";
import { legsOf, partiesOf } from "@/lib/beta/engine";
import type { BetaTrade } from "@/lib/beta/types";
import { seasonOf } from "@/lib/season/config";
import {
  describeTarget,
  EVERYONE,
  MAX_CHAT_TEXT,
  mentionParts,
  namesFor,
  REACTIONS,
  reactionLine,
  reactionOf,
  type ChatMessage,
  type ChatTarget,
  type ChatTargetInput,
} from "@/lib/beta/chat";
import { MANAGERS_BY_TEAM } from "@/content/managers";
import { useBeta } from "./BetaContext";
import { Reactions } from "./Reactions";
import ChatBet from "./ChatBet";
// Polls load only when one is in the chat or someone starts one (ChatPoll.tsx).
const PollCard = dynamic(() => import("./ChatPoll").then((m) => m.PollCard), { ssr: false });
const PollDialog = dynamic(() => import("./ChatPoll").then((m) => m.PollDialog), { ssr: false });
import { ForecastCard } from "./Weather";
import { useOpenMatchup } from "./Matchups";
import { useOpenCard } from "./PlayerCard";
import { and, Gets, statusLabel } from "./TradeSummary";
import { bodyText, Empty } from "./ui";

// The league chat, and the React button that sits on trades, pickups and lineups. A reaction posts a
// line to the chat ("Daniel laughed at Nicholas starting Justin Tucker") with the comment under it.
// Trade offers show up in the chat too, when they're sent, so the league can react to them right there.

const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
function dayLabel(t: number): string {
  const d = new Date(t);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
  });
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
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({ emoji: reactionOf(id)?.emoji ?? "", n }));
}

/**
 * The React button: what the league has said so far (emoji counts and comment count), and a tap to add
 * your own reaction and comment. `compact` is the icon-only version for tight rows (matchup lineups);
 * `outlined` stands out more, where it's on its own (the weekly recap). `label` replaces "React" until someone has.
 */
export function ReactButton({
  target,
  compact,
  outlined,
  label = "React",
}: {
  target: ChatTargetInput;
  compact?: boolean;
  outlined?: boolean;
  label?: string;
}) {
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
            sx={{
              flexShrink: 0,
              borderRadius: 3,
              px: 0.5,
              py: 0.25,
              gap: 0.25,
              color: "text.secondary",
              fontSize: "0.75rem",
              "&:hover": { bgcolor: "action.hover" },
            }}
          >
            {summary ? <span>{summary}</span> : <AddReactionOutlinedIcon sx={{ fontSize: 17 }} />}
          </ButtonBase>
        </Tooltip>
      ) : (
        <Button
          size="small"
          variant={outlined ? "outlined" : "text"}
          color="inherit"
          aria-label={aria}
          startIcon={summary ? undefined : <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />}
          onClick={() => setOpen(true)}
          sx={{
            color: "text.secondary",
            minWidth: 0,
            px: 1,
            textTransform: "none",
            fontSize: { xs: "0.75rem", sm: "0.8125rem" },
          }}
        >
          {summary ? `${summary}${comments ? ` · ${comments} 💬` : ""}` : label}
        </Button>
      )}
      {open && <ReactDialog target={target} described={described} said={said} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReactDialog({
  target,
  described,
  said,
  onClose,
}: {
  target: ChatTargetInput;
  described: ChatTarget;
  said: ChatMessage[];
  onClose: () => void;
}) {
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
        {described.news && (
          <Box sx={{ mb: 1.5 }}>
            <StoryCard news={described.news} />
          </Box>
        )}
        {described.weather && (
          <Box sx={{ mb: 1.5 }}>
            <ForecastCard weather={described.weather} />
          </Box>
        )}
        <Box
          role="radiogroup"
          aria-label="Reaction"
          sx={{
            display: "grid",
            gridTemplateColumns: `repeat(${REACTIONS.length}, minmax(0, 1fr))`,
            gap: 0.5,
            mb: 1.5,
          }}
        >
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
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1, minHeight: "1.4em", fontSize: bodyText }}>
          {preview ? (
            <>
              Posts to the league chat
              {target.kind === "trade" && described.label.includes("offer") ? ", with the offer" : ""}
              {target.kind === "news" ? ", with the story" : ""}
              {target.kind === "weather" ? ", with the forecast" : ""}: <strong>{preview}</strong>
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
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: "0.75rem",
                textTransform: "uppercase",
                letterSpacing: "0.04em",
                color: "text.secondary",
                mb: 0.5,
              }}
            >
              What the league said
            </Typography>
            <Stack spacing={0.75} sx={{ maxHeight: 220, overflowY: "auto" }}>
              {said.map((m) => (
                <Stack key={m.id} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                  <ManagerAvatar name={m.manager} size={24} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontSize: bodyText }}>
                      <strong>{m.manager}</strong> {reactionOf(m.reaction)?.emoji ?? ""}
                      <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 0.75 }}>
                        {dayLabel(m.at)} {time(m.at)}
                      </Typography>
                    </Typography>
                    {m.text && (
                      <Typography
                        variant="body2"
                        sx={{ fontSize: bodyText, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                      >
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

/** The story a news reaction is about, in the chat and in the window you react from. */
function StoryCard({ news }: { news: NonNullable<ChatTarget["news"]> }) {
  const t = Date.parse(news.published);
  return (
    <Box
      sx={{
        mt: 0.5,
        px: 1.25,
        py: 0.75,
        borderRadius: "10px",
        border: 1,
        borderColor: "divider",
        borderLeft: 3,
        borderLeftColor: "primary.main",
        bgcolor: "background.paper",
        maxWidth: 520,
      }}
    >
      <Typography variant="caption" color="textSecondary" sx={{ display: "block" }}>
        📰 News{Number.isNaN(t) ? "" : ` · ${dayLabel(t)}`}
      </Typography>
      <Typography variant="body2" sx={{ fontSize: bodyText, fontWeight: 700, overflowWrap: "anywhere" }}>
        {news.headline}
      </Typography>
      {news.body && (
        <Typography
          variant="body2"
          color="textSecondary"
          sx={{ mt: 0.25, fontSize: bodyText, overflowWrap: "anywhere" }}
        >
          {news.body}
        </Typography>
      )}
      {news.link && (
        <Link href={news.link} target="_blank" rel="noopener noreferrer" variant="body2" sx={{ fontSize: bodyText }}>
          Read more
        </Link>
      )}
    </Box>
  );
}

/**
 * Where a reaction's subject lives: the Trades page, the Activity page, the matchup it was in, or the card of
 * the player the news is about.
 */
function TargetLink({ target, children }: { target: ChatTarget; children: ReactNode }) {
  const { week: recapWeek, openRecapOf } = useRecap();
  const { state, players, espnIdOf } = useBeta();
  const openMatchup = useOpenMatchup();
  const openCard = useOpenCard();
  if (target.kind === "news") {
    const p = players.find((x) => espnIdOf(x) === target.news?.espn);
    if (!p) return <>{children}</>;
    return (
      <Link
        component="button"
        color="inherit"
        underline="hover"
        onClick={() => openCard(p)}
        sx={{ font: "inherit", textAlign: "left", verticalAlign: "baseline" }}
      >
        {children}
      </Link>
    );
  }
  // A forecast is in the card under the reaction.
  if (target.kind === "weather") return <>{children}</>;
  if (target.kind === "release")
    return (
      <Link href="#releases" color="inherit" underline="hover">
        {children}
      </Link>
    );
  // A schedule swap opens on that pair (ScheduleSwap.tsx reads the link).
  if (target.kind === "swap" && target.manager && target.schedule)
    return (
      <Link
        href={`#swap/${target.manager.toLowerCase()}-with-${target.schedule.toLowerCase()}`}
        color="inherit"
        underline="hover"
      >
        {children}
      </Link>
    );
  if (target.kind === "recap") {
    // Only the latest week's recaps are kept.
    if (target.week !== recapWeek || !target.manager) return <>{children}</>;
    return (
      <Link
        component="button"
        color="inherit"
        underline="hover"
        onClick={() => openRecapOf(target.manager!)}
        sx={{ font: "inherit", textAlign: "left", verticalAlign: "baseline" }}
      >
        {children}
      </Link>
    );
  }
  if (target.kind === "lineup") {
    const game =
      target.week && target.manager
        ? state?.matchups[String(target.week)]?.find((g) => g[0] === target.manager || g[1] === target.manager)
        : undefined;
    if (!game) return <>{children}</>;
    const [a, b] = game[0] === target.manager ? [game[1], game[0]] : [game[0], game[1]];
    return (
      <Link
        component="button"
        color="inherit"
        underline="hover"
        onClick={() => openMatchup(target.week!, a, b)}
        sx={{ font: "inherit", textAlign: "left", verticalAlign: "baseline" }}
      >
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

/** The emoji under a message. An archived message keeps the reactions it had; they can't change any more. */
function MessageReactions({
  m,
  picker,
  onClosePicker,
  archived,
}: {
  m: ChatMessage;
  picker: HTMLElement | null;
  onClosePicker: () => void;
  archived?: boolean;
}) {
  const { reactChat } = useBeta();
  return (
    <Reactions
      reactions={m.reactions}
      onToggle={archived ? null : (id) => reactChat(m.id, id).then((err) => err && window.alert(err))}
      picker={picker}
      onClosePicker={onClosePicker}
      what="this message"
    />
  );
}

function Message({
  m,
  mine,
  canDelete,
  first,
  offer,
  archived,
}: {
  m: ChatMessage;
  mine: boolean;
  canDelete: boolean;
  first: boolean;
  offer?: BetaTrade;
  archived?: boolean;
}) {
  const { me, deleteChat } = useBeta();
  const [picker, setPicker] = useState<HTMLElement | null>(null);
  const [editing, setEditing] = useState(false);
  const canEdit = mine && !archived && !m.pending && !m.bet && !m.poll;
  const r = reactionOf(m.reaction);
  // Your own message on its way to the server: shown faded, with nothing to do to it yet.
  const sending = !!m.pending;
  return (
    <Stack
      id={`msg-${m.id}`}
      direction="row"
      spacing={1.25}
      sx={{
        alignItems: "flex-start",
        px: { xs: 0.5, sm: 1 },
        pt: first ? 1 : 0.25,
        pb: 0.25,
        opacity: sending ? 0.6 : 1,
        transition: "opacity 160ms",
        "&:hover .chat-tool": { opacity: 1 },
      }}
    >
      <Box sx={{ width: 34, flexShrink: 0 }}>{first && <ManagerAvatar name={m.manager} size={34} />}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {first && (
          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: bodyText }}>
            {m.manager}
            <Typography component="span" variant="caption" color="textSecondary" sx={{ ml: 0.75, fontWeight: 400 }}>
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
        {/* An offer isn't in the chat on its own; reacting to one posts it here, under the reaction. */}
        {offer && <TradeCard t={offer} />}
        {m.target?.news && <StoryCard news={m.target.news} />}
        {m.target?.weather && <ForecastCard weather={m.target.weather} />}
        {m.bet && <ChatBet id={m.bet} />}
        {/* A poll shows its question itself. */}
        {m.poll && <PollCard m={m} />}
        {editing ? (
          <EditBox m={m} onDone={() => setEditing(false)} />
        ) : (
          !m.poll &&
          (!!m.text || !!m.edits?.length) && (
            <Typography
              variant="body2"
              sx={{
                fontSize: { xs: "0.875rem", sm: "0.9375rem" },
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                mt: m.target ? 0.5 : 0,
              }}
            >
              <WithMentions text={m.text} from={m.manager} me={me} />
              {!!m.edits?.length && <EditedMark m={m} />}
            </Typography>
          )
        )}
        {sending && (
          <Typography variant="caption" color="textSecondary" sx={{ display: "block" }}>
            Sending…
          </Typography>
        )}
        <MessageReactions m={m} picker={picker} onClosePicker={() => setPicker(null)} archived={archived} />
      </Box>
      {me && !archived && !sending && (
        <Tooltip title="React">
          <IconButton
            className="chat-tool"
            size="small"
            aria-label={`React to ${m.manager}'s message`}
            onClick={(e) => setPicker(e.currentTarget)}
            sx={{
              opacity: { xs: 0.45, sm: picker ? 1 : 0 },
              transition: "opacity 120ms",
              "&:focus-visible": { opacity: 1 },
            }}
          >
            <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      )}
      {canEdit && !editing && (
        <Tooltip title="Edit">
          <IconButton
            className="chat-tool"
            size="small"
            aria-label="Edit message"
            onClick={() => setEditing(true)}
            sx={{ opacity: { xs: 0.45, sm: 0 }, transition: "opacity 120ms", "&:focus-visible": { opacity: 1 } }}
          >
            <EditOutlinedIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      )}
      {canDelete && !archived && !sending && (
        <IconButton
          className="chat-tool"
          size="small"
          aria-label="Delete message"
          onClick={() =>
            window.confirm("Delete this message for everyone?") &&
            deleteChat(m.id).then((err) => err && window.alert(err))
          }
          sx={{ opacity: { xs: 0.45, sm: 0 }, transition: "opacity 120ms", "&:focus-visible": { opacity: 1 } }}
        >
          <DeleteOutlineIcon sx={{ fontSize: 18 }} />
        </IconButton>
      )}
    </Stack>
  );
}

/** Your message's text, open to change in place. Enter saves (Shift+Enter is a new line); Escape puts it back. */
function EditBox({ m, onDone }: { m: ChatMessage; onDone: () => void }) {
  const { editChat } = useBeta();
  const [draft, setDraft] = useState(m.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // Your newest message sits by the box to type in: bring Save and Cancel up above it.
  useEffect(() => {
    boxRef.current?.scrollIntoView?.({ block: "nearest" });
  }, []);
  async function save() {
    if (draft.trim() === m.text) return onDone();
    setSaving(true);
    const err = await editChat(m.id, draft);
    setSaving(false);
    if (err) setError(err);
    else onDone();
  }
  return (
    <Box ref={boxRef} sx={{ mt: m.target ? 0.5 : 0.25, maxWidth: 560, scrollMarginBottom: { xs: 160, sm: 96 } }}>
      <TextField
        autoFocus
        fullWidth
        multiline
        maxRows={8}
        size="small"
        value={draft}
        disabled={saving}
        onChange={(e) => setDraft(e.target.value.slice(0, MAX_CHAT_TEXT))}
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void save();
          } else if (e.key === "Escape") onDone();
        }}
        slotProps={{ htmlInput: { "aria-label": "Edit your message" } }}
        error={!!error}
        helperText={error ?? undefined}
      />
      <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
        <Button size="small" variant="contained" disableElevation onClick={() => void save()} disabled={saving}>
          Save
        </Button>
        <Button size="small" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
      </Stack>
    </Box>
  );
}

/** "(edited)" after an edited message. Tapping it shows what the message said before each edit. */
function EditedMark({ m }: { m: ChatMessage }) {
  const [at, setAt] = useState<HTMLElement | null>(null);
  const versions = m.edits ?? [];
  const when = (t: number) => `${dayLabel(t)}, ${time(t)}`;
  return (
    <>
      <ButtonBase
        onClick={(e) => setAt(e.currentTarget)}
        aria-label="Edited: see the earlier versions"
        sx={{
          ml: 0.75,
          font: "inherit",
          fontSize: "0.75rem",
          color: "text.secondary",
          verticalAlign: "baseline",
          borderRadius: 1,
          "&:hover": { textDecoration: "underline" },
        }}
      >
        (edited)
      </ButtonBase>
      <Popover
        open={!!at}
        anchorEl={at}
        onClose={() => setAt(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { maxWidth: 360, p: 1.5 } } }}
      >
        <Typography sx={{ fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Edit history
        </Typography>
        <Stack spacing={1} sx={{ mt: 1 }}>
          {[...versions, { text: m.text, at: m.editedAt ?? m.at }].map((v, i) => {
            const now = i === versions.length;
            return (
              <Box key={i} sx={{ borderLeft: 3, borderColor: now ? "secondary.main" : "divider", pl: 1 }}>
                <Typography variant="caption" color="textSecondary">
                  {i === 0 ? "Original" : now ? "Now" : `Edit ${i}`} · {when(v.at)}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ fontSize: bodyText, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  color={v.text ? "textPrimary" : "textSecondary"}
                >
                  {v.text || "(no comment)"}
                </Typography>
              </Box>
            );
          })}
        </Stack>
      </Popover>
    </>
  );
}

/**
 * A trade as a card in the chat: what each team gets, its status and a React button. Finished trades get
 * one in the timeline; an offer only shows up inside the reaction someone posted about it.
 */
function TradeCard({ t }: { t: BetaTrade }) {
  const { me } = useBeta();
  const parties = partiesOf(t);
  const legs = legsOf(t);
  const done = t.status === "completed";
  const what = t.counterOf ? "a counter-offer" : parties.length > 2 ? "a three-way trade offer" : "a trade offer";
  const title = done ? `Trade done: ${and(parties)}` : `${t.from} sent ${and(parties.slice(1))} ${what}`;
  return (
    <Box
      data-trade-card={t.id}
      sx={{
        mt: 0.5,
        px: 1.25,
        pt: 0.75,
        pb: 0.25,
        borderRadius: "10px",
        border: 1,
        borderColor: "divider",
        borderLeft: 3,
        borderLeftColor: done ? "success.main" : "primary.main",
        bgcolor: "background.paper",
        maxWidth: 520,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", rowGap: 0.5 }}>
        <Typography variant="body2" sx={{ fontSize: bodyText, fontWeight: 600 }}>
          🤝{" "}
          <Link href="#trades" color="inherit" underline="hover">
            {title}
          </Link>
        </Typography>
        {!done && (
          <Chip
            size="small"
            label={statusLabel(t)}
            color={t.status === "review" ? "warning" : "default"}
            sx={{ height: 20, fontSize: "0.75rem" }}
          />
        )}
      </Stack>
      <Stack spacing={0.25} sx={{ mt: 0.5 }}>
        {parties.map((m) => (
          <Gets key={m} t={{ names: t.names, legs, parties }} m={m} me={me ?? ""} />
        ))}
      </Stack>
      {t.note && (
        <Typography variant="body2" color="textSecondary" sx={{ fontStyle: "italic", mt: 0.5, fontSize: bodyText }}>
          “{t.note}” — {t.from}
        </Typography>
      )}
      <Box sx={{ mt: 0.25, ml: -1 }}>
        <ReactButton target={{ kind: "trade", id: t.id }} />
      </Box>
    </Box>
  );
}

/** A finished trade in the timeline, at the moment it went through. */
function TradeDone({ t, at }: { t: BetaTrade; at: number }) {
  return (
    <Stack direction="row" spacing={1.25} sx={{ alignItems: "flex-start", px: { xs: 0.5, sm: 1 }, pt: 1, pb: 0.25 }}>
      <Box sx={{ width: 34, flexShrink: 0 }} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="caption" color="textSecondary">
          {time(at)}
        </Typography>
        <TradeCard t={t} />
      </Box>
    </Stack>
  );
}

type Entry =
  | { kind: "message"; at: number; who: string; m: ChatMessage; archived?: boolean }
  | { kind: "trade"; at: number; who: string; t: BetaTrade };

/** Same sender within 5 minutes reads as one block (no repeated name and avatar). */
const GROUP_MS = 5 * 60_000;

const MANAGERS = Object.values(MANAGERS_BY_TEAM);

/** A message's text with each @-named manager picked out, and you (or everyone) in the league's accent color. */
function WithMentions({ text, from, me }: { text: string; from: string; me: string | null }) {
  if (!text.includes("@")) return <>{text}</>;
  return (
    <>
      {mentionParts(text, namesFor(from, MANAGERS)).map((part, i) => {
        if (typeof part === "string") return <Fragment key={i}>{part}</Fragment>;
        const { who } = part;
        const you = who === me || who === EVERYONE;
        return (
          <Box
            key={i}
            component="span"
            sx={{
              fontWeight: 700,
              color: you ? "secondary.main" : "primary.main",
              ...(you ? { bgcolor: "action.selected", borderRadius: 1, px: 0.25 } : {}),
            }}
          >
            @{who}
          </Box>
        );
      })}
    </>
  );
}

export default function BetaChat() {
  const { me, commissioner, chat, chatLoaded, chatArchived, loadChatArchive, postChat, markChatRead, state } =
    useBeta();
  // Older messages move to their season's archive once the chat fills up. "Earlier messages" loads them
  // a season at a time, newest season first, above the chat.
  const [earlier, setEarlier] = useState<{ season: number; messages: ChatMessage[] }[]>([]);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const nextSeason = Object.keys(chatArchived)
    .map(Number)
    .filter((y) => chatArchived[y] > 0 && !earlier.some((e) => e.season === y))
    .sort((a, b) => b - a)[0];
  async function showEarlier() {
    if (nextSeason === undefined) return;
    setLoadingEarlier(true);
    const messages = await loadChatArchive(nextSeason);
    setLoadingEarlier(false);
    if (!messages) return setError("Couldn't load the earlier messages. Try again.");
    // Keep the spot on screen: the page grows above what you're reading.
    const before = document.documentElement.scrollHeight;
    flushSync(() => setEarlier((old) => [...old, { season: nextSeason, messages }]));
    window.scrollBy(0, document.documentElement.scrollHeight - before);
  }
  // Messages and finished trades, in the order they happened. Trades older than the oldest message
  // shown stay off. Offers aren't posted on their own: one only shows up when someone reacts to it,
  // inside the first reaction about it (see `offers`).
  const entries = useMemo(() => {
    const old = earlier.flatMap((e) => e.messages);
    const anyArchived = Object.values(chatArchived).some((n) => n > 0);
    const since = old.length ? Math.min(...old.map((m) => m.at)) : anyArchived && chat.length ? chat[0].at : 0;
    const done = (state?.trades ?? []).filter(
      (t) => t.status === "completed" && (t.resolvedAt ?? t.createdAt) >= since,
    );
    const list: Entry[] = [
      ...old.map((m): Entry => ({ kind: "message", at: m.at, who: m.manager, m, archived: true })),
      ...chat.map((m): Entry => ({ kind: "message", at: m.at, who: m.manager, m })),
      ...done.map((t): Entry => ({ kind: "trade", at: t.resolvedAt ?? t.createdAt, who: "", t })),
    ];
    return list.sort((a, b) => a.at - b.at);
  }, [chat, earlier, chatArchived, state?.trades]);
  // The offer card each reaction carries: the first reaction to an offer, made before it went through.
  const offers = useMemo(() => {
    const byId = new Map((state?.trades ?? []).map((t) => [`trade:${t.id}`, t]));
    const shown = new Set<string>();
    const out = new Map<string, BetaTrade>();
    for (const m of chat) {
      const t = m.target?.kind === "trade" ? byId.get(m.target.key) : undefined;
      if (!t || shown.has(t.id) || (t.status === "completed" && m.at >= (t.resolvedAt ?? 0))) continue;
      shown.add(t.id);
      out.set(m.id, t);
    }
    return out;
  }, [chat, state?.trades]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const seen = useRef(0);
  const lastSeen = useRef("");

  // Open at the newest message; follow new ones if you're already near the bottom (or just posted).
  useLayoutEffect(() => {
    // Wait for the league too, so the trade offers are in before the first scroll to the bottom.
    if (!chatLoaded || !state || !entries.length) return;
    const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 240;
    const last = entries[entries.length - 1];
    const lastKey = last.kind === "message" ? last.m.id : `trade:${last.t.id}`;
    // Your own new message brings you down; earlier messages loading in above don't.
    const mineNew = lastKey !== lastSeen.current && last.who === me;
    if (seen.current === 0 || nearBottom || mineNew) {
      // The box is the last thing on the page (globals.css), so the end of the page is the newest message.
      window.scrollTo(0, document.documentElement.scrollHeight);
    }
    seen.current = entries.length;
    lastSeen.current = lastKey;
  }, [entries, chatLoaded, state, me]);

  // The box grows as you type more lines; at the bottom, the page follows, so it doesn't cover the newest message.
  useLayoutEffect(() => {
    if (!text && !error) return;
    const page = document.documentElement;
    const below = page.scrollHeight - window.innerHeight - window.scrollY;
    if (below > 0 && below < 130) window.scrollTo(0, page.scrollHeight);
  }, [text, error]);

  // Reading it here clears the badge.
  useEffect(() => {
    if (document.visibilityState === "visible") markChatRead();
    const onVis = () => document.visibilityState === "visible" && markChatRead();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [markChatRead]);

  // The message goes in the chat the moment you send it (marked as sending; see postChat), so the box
  // clears right away and you can keep typing. If it doesn't go through, your words come back.
  function send() {
    const body = text.trim();
    if (!body) return;
    setError(null);
    setText("");
    postChat({ text: body }).then((err) => {
      if (!err) return;
      setError(err);
      setText((now) => now || body);
    });
  }

  // Typing "@" and the start of a name offers the managers it could be.
  const typing = /(?:^|\s)@([A-Za-z]*)$/.exec(text)?.[1];
  const suggestions =
    typing === undefined
      ? []
      : namesFor(me, MANAGERS)
          .filter((m) => m !== me && m.toLowerCase().startsWith(typing.toLowerCase()))
          .slice(0, 6);
  function mention(name: string) {
    setText((t) => t.replace(/@[A-Za-z]*$/, `@${name} `));
    input.current?.focus();
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    // Enter sends on a keyboard; Shift+Enter is a new line. Phones use the send button.
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      e.preventDefault();
      send();
    }
  }

  return (
    <Box>
      {!chatLoaded ? null : entries.length === 0 ? (
        <Empty>
          No messages yet. Say something, or hit React on a trade, a pickup, a player&apos;s news or someone&apos;s
          lineup.
        </Empty>
      ) : (
        <Box role="log" aria-label="League chat" aria-live="polite">
          {nextSeason !== undefined && (
            <Box sx={{ textAlign: "center", my: 1 }}>
              <Button
                size="small"
                variant="outlined"
                onClick={showEarlier}
                disabled={loadingEarlier}
                sx={{ borderRadius: 4, textTransform: "none" }}
              >
                {loadingEarlier ? "Loading…" : `Earlier messages · ${nextSeason} season (${chatArchived[nextSeason]})`}
              </Button>
            </Box>
          )}
          {entries.map((e, i) => {
            const prev = entries[i - 1];
            const newDay = !prev || new Date(prev.at).toDateString() !== new Date(e.at).toDateString();
            // Where one season's chat ends and the next begins (only once there's more than one on screen).
            const newSeason = prev ? seasonOf(prev.at) !== seasonOf(e.at) : earlier.length > 0;
            // A trade offer always starts its own block, and so does whatever comes after one.
            const plain = (x: Entry) =>
              x.kind === "message"
                ? x.m.target
                  ? "target"
                  : x.m.bet || x.m.poll
                    ? `card:${x.m.id}`
                    : "text"
                : "trade";
            const first =
              newDay ||
              !prev ||
              prev.who !== e.who ||
              e.at - prev.at > GROUP_MS ||
              plain(prev) !== plain(e) ||
              e.kind === "trade";
            return (
              <Fragment key={e.kind === "message" ? e.m.id : `trade:${e.t.id}`}>
                {newSeason && (
                  <Divider sx={{ my: 2, "&::before, &::after": { borderColor: "secondary.main" } }}>
                    <Typography
                      sx={{
                        fontWeight: 800,
                        fontSize: "0.8rem",
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: "secondary.main",
                      }}
                    >
                      {seasonOf(e.at)} season
                    </Typography>
                  </Divider>
                )}
                {newDay && (
                  <Typography
                    variant="caption"
                    color="textSecondary"
                    sx={{
                      display: "block",
                      textAlign: "center",
                      fontWeight: 700,
                      my: 1.5,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      fontSize: "0.75rem",
                    }}
                  >
                    {dayLabel(e.at)}
                  </Typography>
                )}
                {e.kind === "trade" ? (
                  <TradeDone t={e.t} at={e.at} />
                ) : (
                  <Message
                    m={e.m}
                    mine={e.m.manager === me}
                    canDelete={e.m.manager === me || commissioner}
                    first={first}
                    offer={e.archived ? undefined : offers.get(e.m.id)}
                    archived={e.archived}
                  />
                )}
              </Fragment>
            );
          })}
        </Box>
      )}

      {/* The box to type in stays at the bottom of the screen, above the phone's tab bar, or its keyboard while
          that's up (the tab bar hides then). Nothing comes after it on the page (see globals.css and BetaApp), so
          scrolled all the way down it's still there, right under the newest message. */}
      <Box
        sx={{
          position: "sticky",
          bottom: { xs: "calc(60px + max(env(safe-area-inset-bottom), 10px))", sm: 0 },
          "@media (display-mode: standalone) and (max-width: 599.95px)": {
            bottom: "calc(60px + max(env(safe-area-inset-bottom), 24px))",
          },
          "[data-keyboard=chat] &": { bottom: "var(--keyboard)" },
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
        {suggestions.length > 0 && (
          <Stack
            direction="row"
            role="listbox"
            aria-label="Mention someone"
            sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }}
          >
            {suggestions.map((name) => (
              <Chip
                key={name}
                role="option"
                aria-selected={false}
                avatar={<ManagerAvatar name={name} size={24} />}
                label={name}
                // Keep the keyboard up on a phone: the tap mustn't take focus from the box.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => mention(name)}
                sx={{ fontWeight: 600 }}
              />
            ))}
          </Stack>
        )}
        <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end" }}>
          {/* Only the commissioner starts polls. */}
          {commissioner && (
            <IconButton aria-label="Start a poll" onClick={() => setPolling(true)} sx={{ mb: 0.25 }}>
              <PollOutlinedIcon />
            </IconButton>
          )}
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
            inputRef={input}
            slotProps={{ htmlInput: { maxLength: MAX_CHAT_TEXT, "data-chat-box": "" } }}
            sx={{ "& .MuiInputBase-root": { borderRadius: 3, bgcolor: "background.paper" } }}
          />
          <IconButton
            color="primary"
            aria-label="Send"
            disabled={!text.trim()}
            // Keep the keyboard up on a phone, to go on typing.
            onMouseDown={(e) => e.preventDefault()}
            onClick={send}
            sx={{ mb: 0.25 }}
          >
            <SendIcon />
          </IconButton>
        </Stack>
        {polling && <PollDialog onClose={() => setPolling(false)} />}
      </Box>
    </Box>
  );
}
