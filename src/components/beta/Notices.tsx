"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import type { Notice } from "@/lib/beta/types";
import { usePrefs } from "@/components/PrefsProvider";
import { useBeta, useNow } from "./BetaContext";

const SHOW_FOR_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * League-wide alerts, such as the NFL's stat corrections to a finished week: shown on every tab until
 * the manager closes them (saved with their settings, so on every device) or for a week.
 */
export default function Notices({ notices, me }: { notices: Notice[] | undefined; me: string | null }) {
  const now = useNow();
  const { second } = useBeta();
  // What you closed is saved with your settings, so it stays closed on your other devices.
  const { prefs, save } = usePrefs();
  const league = second ? "ss" : "beta";
  const closed = me ? (prefs.notices?.[league] ?? []) : [];
  // On a phone each alert is one line until tapped, so My Team's starters still fit on the first screen.
  const [shown, setShown] = useState<string[]>([]);
  const close = (id: string) => save({ notices: { [league]: [...closed, id].slice(-30) } });

  const open = (notices ?? []).filter((n) => !closed.includes(n.id) && (!now || now - n.at < SHOW_FOR_MS));
  if (!open.length) return null;
  return (
    <>
      {open.map((n) => (
        <Alert
          key={n.id}
          severity="warning"
          onClose={() => close(n.id)}
          sx={{ mb: { xs: 1, sm: 2 }, py: { xs: 0, sm: 0.75 }, alignItems: "center" }}
          data-testid="notice"
        >
          <AlertTitle sx={{ fontWeight: 700, m: 0, fontSize: { xs: "0.85rem", sm: "1rem" } }}>
            {n.title}
            {!shown.includes(n.id) && (
              <Button
                size="small"
                onClick={() => setShown((s) => [...s, n.id])}
                sx={{ display: { sm: "none" }, ml: 1, minWidth: 0, py: 0 }}
              >
                Show
              </Button>
            )}
          </AlertTitle>
          <Box
            component="ul"
            sx={{ m: 0, mt: 0.5, pl: 2.5, display: { xs: shown.includes(n.id) ? "block" : "none", sm: "block" } }}
          >
            {n.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </Box>
        </Alert>
      ))}
    </>
  );
}
