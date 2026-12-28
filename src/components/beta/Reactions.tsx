"use client";

import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { REACTIONS } from "@/lib/beta/chat";
import { useBeta } from "./BetaContext";
import { and } from "./TradeSummary";

/** How long a press has to last to count as press-and-hold (shows who reacted, doesn't toggle). */
const HOLD_MS = 450;

/**
 * One reaction under a message: a tap adds or takes back yours; press and hold (or right-click)
 * shows who left each reaction without changing yours. Hovering shows the names too, on a desktop.
 */
function ReactionChip({
  emoji,
  label,
  who,
  mine,
  onTap,
  onHold,
}: {
  emoji: string;
  label: string;
  who: string[];
  mine: boolean;
  onTap: () => void;
  onHold: (el: HTMLElement) => void;
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  // Set when a hold fired, so the click that follows the finger lifting is ignored.
  const held = useRef(false);
  const cancel = () => {
    clearTimeout(timer.current);
    start.current = null;
  };
  return (
    // Desktop hover only: on a phone the hold shows the list instead.
    <Tooltip title={`${emoji} ${and(who)}`} disableTouchListener>
      <ButtonBase
        aria-label={`${label}: ${and(who)}${mine ? " (tap to take yours back, hold to see everyone's)" : " (hold to see everyone's)"}`}
        aria-pressed={mine}
        onPointerDown={(e) => {
          held.current = false;
          start.current = { x: e.clientX, y: e.clientY };
          const el = e.currentTarget;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            held.current = true;
            start.current = null;
            navigator.vibrate?.(10);
            onHold(el);
          }, HOLD_MS);
        }}
        onPointerMove={(e) => {
          // Scrolling the chat isn't a hold.
          if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel();
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => {
          // A phone's long-press menu, or a right-click: show who reacted instead.
          e.preventDefault();
          cancel();
          held.current = true;
          onHold(e.currentTarget);
        }}
        onClick={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          onTap();
        }}
        sx={{
          gap: 0.5,
          px: 0.75,
          py: 0.125,
          borderRadius: 3,
          border: 1,
          borderColor: mine ? "primary.main" : "divider",
          bgcolor: mine ? "action.selected" : "background.paper",
          fontSize: "0.8rem",
          // No text selection or iOS callout on a long press.
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          touchAction: "manipulation",
        }}
      >
        <span aria-hidden>{emoji}</span>
        <span>{who.length}</span>
      </ButtonBase>
    </Tooltip>
  );
}

/**
 * The emoji under something ("🔥 2 😂 1"), each tappable to add or take back yours, and the picker to add one:
 * under a chat message, and under each release note.
 */
export function Reactions({
  reactions,
  onToggle,
  picker,
  onClosePicker,
  what,
  opens = "left",
}: {
  /** Who reacted with what: manager → reaction id. */
  reactions: Readonly<Record<string, string>> | undefined;
  /** Adds yours, swaps it, or (the same one again) takes it back; null when they can't change any more. */
  onToggle: ((id: string) => void) | null;
  picker: HTMLElement | null;
  onClosePicker: () => void;
  /** For the picker's label: "this message". */
  what: string;
  /** Which way the picker opens from its button: left (a chat message's, at its right edge) or right. */
  opens?: "left" | "right";
}) {
  const { me } = useBeta();
  const toggle = (id: string) => {
    onClosePicker();
    onToggle?.(id);
  };
  const groups = REACTIONS.map((r) => ({
    r,
    who: Object.entries(reactions ?? {})
      .filter(([, x]) => x === r.id)
      .map(([w]) => w),
  })).filter((g) => g.who.length);
  // Press and hold a reaction to see who left each one; a tap still adds or takes back yours.
  const [whoAnchor, setWhoAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Popover
        open={!!whoAnchor && groups.length > 0}
        anchorEl={whoAnchor}
        onClose={() => setWhoAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { borderRadius: 2, px: 1.5, py: 1, maxWidth: 280 } } }}
      >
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
          Reactions
        </Typography>
        <Stack spacing={0.5}>
          {groups.map(({ r, who }) => (
            <Stack key={r.id} direction="row" spacing={1} sx={{ alignItems: "baseline" }}>
              <Box component="span" sx={{ fontSize: "1.1rem", lineHeight: 1 }} aria-hidden>
                {r.emoji}
              </Box>
              <Typography variant="body2">
                <Box
                  component="span"
                  sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}
                >
                  {r.label}:{" "}
                </Box>
                {and(who)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Popover>
      {groups.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
          {groups.map(({ r, who }) => (
            <ReactionChip
              key={r.id}
              emoji={r.emoji}
              label={r.label}
              who={who}
              mine={!!me && who.includes(me)}
              onTap={() => toggle(r.id)}
              onHold={(el) => setWhoAnchor(el)}
            />
          ))}
        </Stack>
      )}
      <Popover
        open={!!picker}
        anchorEl={picker}
        onClose={onClosePicker}
        anchorOrigin={{ vertical: "top", horizontal: opens === "left" ? "right" : "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: opens === "left" ? "right" : "left" }}
        slotProps={{ paper: { sx: { borderRadius: 6, p: 0.5 } } }}
      >
        <Stack direction="row" role="group" aria-label={`React to ${what}`}>
          {REACTIONS.map((r) => (
            <Tooltip key={r.id} title={r.label}>
              <ButtonBase
                aria-label={r.label}
                aria-pressed={!!me && reactions?.[me] === r.id}
                onClick={() => toggle(r.id)}
                sx={{
                  fontSize: "1.4rem",
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  bgcolor: me && reactions?.[me] === r.id ? "action.selected" : undefined,
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                {r.emoji}
              </ButtonBase>
            </Tooltip>
          ))}
        </Stack>
      </Popover>
    </>
  );
}
