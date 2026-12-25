"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { checkResetLink } from "@/lib/auth/client";
import { useAuth } from "@/components/AuthProvider";
import ResponsiveDialog from "./ResponsiveDialog";

// Opening a password reset link the commissioner sent ("/?reset=..."): set a new password, which logs
// you in here and out everywhere else. The link works once and lasts two days.

const tokenInUrl = () => new URLSearchParams(window.location.search).get("reset");

/** Takes ?reset= off the address, so a reload or a shared link doesn't carry it. */
function clearToken() {
  const params = new URLSearchParams(window.location.search);
  params.delete("reset");
  const q = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
}

export default function PasswordReset() {
  const { ready, reset } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [manager, setManager] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const t = tokenInUrl();
    if (!t) return;
    let cancelled = false;
    checkResetLink(t).then((res) => {
      if (cancelled) return;
      setToken(t);
      if ("error" in res) setError(res.error);
      else setManager(res.manager);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!token) return null;
  const close = () => {
    clearToken();
    setToken(null);
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await reset(token!, password);
    setBusy(false);
    if (err) setError(err);
    else {
      clearToken();
      setDone(true);
    }
  }

  return (
    <ResponsiveDialog open onClose={close} fullWidth maxWidth="xs" aria-labelledby="reset-title">
      <form onSubmit={submit}>
        <DialogTitle id="reset-title">
          {done ? "You're all set" : manager ? `New password for ${manager}` : "Reset link"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {done ? (
              <Typography>
                Your password is changed and you&apos;re logged in. Anywhere else you were logged in, you&apos;ll need
                the new password.
              </Typography>
            ) : (
              manager && (
                <TextField
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  fullWidth
                />
              )
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {done || !manager ? (
            <Button onClick={done ? () => setToken(null) : close}>{done ? "Done" : "Close"}</Button>
          ) : (
            <>
              <Button onClick={close}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={busy || !password}>
                Set password
              </Button>
            </>
          )}
        </DialogActions>
      </form>
    </ResponsiveDialog>
  );
}
