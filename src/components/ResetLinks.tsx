"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { MANAGERS_BY_TEAM } from "@/content/managers";
import { makeResetLink } from "@/lib/auth/client";

// The commissioner's password reset links: pick a manager, make a one-time link, and text it to them.
// Opening it lets them set a new password (src/components/PasswordReset.tsx).

export default function ResetLinks() {
  const [manager, setManager] = useState("");
  const [link, setLink] = useState<{ manager: string; url: string; expires: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function make() {
    setBusy(true);
    setError(null);
    setLink(null);
    setCopied(false);
    const res = await makeResetLink(manager);
    setBusy(false);
    if ("error" in res) return setError(res.error);
    const expires = new Date(res.expiresAt * 1000).toLocaleString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    setLink({ manager: res.manager, url: `${window.location.origin}${res.path}`, expires });
  }

  return (
    <Stack spacing={1.5}>
      <Typography variant="body2" color="text.secondary">
        For a manager who forgot their password. The link works once and lasts two days; setting a new password logs
        them out everywhere else.
      </Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <TextField
          select
          size="small"
          label="Manager"
          value={manager}
          onChange={(e) => setManager(e.target.value)}
          sx={{ minWidth: 180 }}
        >
          {Object.values(MANAGERS_BY_TEAM).map((m) => (
            <MenuItem key={m} value={m}>
              {m}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="contained" disabled={!manager || busy} onClick={make}>
          Make reset link
        </Button>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {link && (
        <Alert
          severity="success"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() =>
                navigator.clipboard?.writeText(link.url).then(
                  () => setCopied(true),
                  () => setCopied(false),
                )
              }
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          }
        >
          Send this to {link.manager}. It expires {link.expires}.
          <Typography
            component="div"
            variant="body2"
            sx={{ mt: 0.5, fontFamily: "monospace", overflowWrap: "anywhere", userSelect: "all" }}
          >
            {link.url}
          </Typography>
        </Alert>
      )}
    </Stack>
  );
}
