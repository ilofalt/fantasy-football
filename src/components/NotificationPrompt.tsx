"use client";

import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Portal from "@mui/material/Portal";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { useAuth } from "./AuthProvider";
import { ASK_KEY, canAsk, useNotifications } from "./NotificationSwitch";
import { useRecap } from "./WeeklyRecap";

const WEEK_MS = 7 * 24 * 3600_000;

/**
 * Asks a logged-in manager to turn notifications on, from this phone or browser. It waits for the weekly
 * recap to be closed, comes back a week after "Not now", and never shows once they're on, were turned off
 * by hand, or are blocked. On an iPhone it only works from the Home Screen app; InstallPrompt covers Safari.
 */
export default function NotificationPrompt() {
  const { user } = useAuth();
  const { isOpen: recapOpen } = useRecap();
  const { on, busy, note, turnOn } = useNotifications();
  const [due, setDue] = useState(false);
  // Turned on from here: stays up to say so.
  const [done, setDone] = useState(false);

  useEffect(() => {
    let until: string | null = null;
    try {
      until = localStorage.getItem(ASK_KEY);
    } catch {
      // Storage can be unavailable (private mode): ask.
    }
    if (!canAsk() || until === "never" || Date.now() < Number(until ?? 0)) return;
    // A moment later, once the matchup it sits over is open: a window hides what was there before it from screen readers.
    const timer = setTimeout(() => setDue(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  if (!user || !due || recapOpen || on === null || (on && !done)) return null;

  const close = () => {
    setDue(false);
    try {
      if (!on) localStorage.setItem(ASK_KEY, String(Date.now() + WEEK_MS));
    } catch {
      // ignore
    }
  };

  return (
    // Over the matchup the league site opens on.
    <Portal>
      <Paper
        elevation={6}
        role="dialog"
        aria-label="Turn on notifications"
        sx={{
          position: "fixed",
          left: { xs: 12, sm: "auto" },
          right: 12,
          maxWidth: { sm: 380 },
          // Above the bottom tab bar on phones.
          bottom: {
            xs: "calc(72px + max(env(safe-area-inset-bottom), 10px))",
            sm: "calc(12px + env(safe-area-inset-bottom))",
          },
          zIndex: (theme) => theme.zIndex.snackbar,
          "[data-keyboard] &": { display: "none" },
          p: 2,
          borderRadius: 3,
          borderLeft: 4,
          borderColor: "primary.main",
        }}
      >
        <IconButton aria-label="Dismiss" size="small" onClick={close} sx={{ position: "absolute", top: 6, right: 6 }}>
          <CloseIcon fontSize="small" />
        </IconButton>
        <Typography variant="h5" component="p" sx={{ fontSize: "1.05rem", mb: 0.5, pr: 4 }}>
          {on ? "Notifications are on" : "Turn on notifications?"}
        </Typography>
        <Typography variant="body2" color="textSecondary" role="status">
          {note ??
            "Find out how you did when each week's recap goes up. If you're in the Toilet Bowl, hear about your players' touchdowns too. Roasts included."}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
          {on ? (
            <Button size="small" variant="contained" onClick={close}>
              Done
            </Button>
          ) : (
            <>
              <Button
                size="small"
                variant="contained"
                disabled={busy}
                onClick={() => {
                  setDone(true);
                  turnOn();
                }}
              >
                {note ? "Try again" : "Turn on"}
              </Button>
              <Button size="small" color="inherit" onClick={close}>
                Not now
              </Button>
            </>
          )}
        </Stack>
      </Paper>
    </Portal>
  );
}
