"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import IosShareIcon from "@mui/icons-material/IosShare";

const DISMISS_KEY = "ff-install-dismissed";

function isIosSafari() {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // Chrome/Firefox/Edge on iOS can also add to the Home Screen now, but the
  // Share-sheet instructions below are Safari's.
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && !isOtherBrowser;
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Registers the service worker and, on iPhone Safari, shows a one-time
// "Add to Home Screen" hint (iOS has no automatic install prompt).
export default function InstallPrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      // Storage can be unavailable (private mode); just show the hint.
    }
    if (!dismissed && isIosSafari() && !isStandalone()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShow(true);
    }
  }, []);

  if (!show) return null;

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  return (
    <Paper
      elevation={6}
      role="dialog"
      aria-label="Install the league app"
      sx={{
        position: "fixed",
        left: 12,
        right: 12,
        // Above the bottom tab bar on phones.
        bottom: {
          xs: "calc(72px + max(env(safe-area-inset-bottom), 10px))",
          sm: "calc(12px + env(safe-area-inset-bottom))",
        },
        zIndex: (theme) => theme.zIndex.snackbar,
        "[data-keyboard] &": { display: "none" },
        p: 2,
        pr: 5,
        borderRadius: 3,
        borderLeft: 4,
        borderColor: "primary.main",
      }}
    >
      <IconButton aria-label="Dismiss" size="small" onClick={dismiss} sx={{ position: "absolute", top: 6, right: 6 }}>
        <CloseIcon fontSize="small" />
      </IconButton>
      <Typography variant="h5" component="p" sx={{ fontSize: "1.05rem", mb: 0.5 }}>
        Get the league app
      </Typography>
      <Typography variant="body2" color="textSecondary">
        Tap{" "}
        <Box component="span" sx={{ display: "inline-flex", verticalAlign: "text-bottom", color: "primary.main" }}>
          <IosShareIcon fontSize="small" aria-label="Share" />
        </Box>{" "}
        then <strong>Add to Home Screen</strong> to put the league on your phone like a real app. On an iPhone,
        that&apos;s also how you get notifications.
      </Typography>
    </Paper>
  );
}
