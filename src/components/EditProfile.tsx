"use client";

import { useEffect, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { changePassword } from "@/lib/auth/client";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/rules";
import { NOTIFICATIONS_ON } from "@/lib/notify/config";
import { loadPhotos, removePhoto, squareJpeg, uploadPhoto, usePhoto } from "@/lib/photos/client";
import { useAuth } from "./AuthProvider";
import { ColorwayOptions } from "./ColorwayPicker";
import ManagerAvatar from "./ManagerAvatar";
import { NotificationSettings } from "./NotificationSwitch";
import ResponsiveDialog from "./ResponsiveDialog";

// Edit profile, from the account menu: your picture, notifications, colors, a new password, and logging out.

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="section" aria-label={title}>
      <Typography variant="overline" component="h3" color="textSecondary" sx={{ display: "block", mb: 1 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function Picture({ manager }: { manager: string }) {
  const own = usePhoto(manager);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Up to date, in case it was changed on another phone since the page opened.
  useEffect(() => loadPhotos(true), []);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    setError(await work());
    setBusy(false);
  };

  const picked = (file: File | undefined) => {
    if (!file) return;
    void run(async () => {
      let image: string;
      try {
        image = await squareJpeg(file);
      } catch {
        return "That file couldn't be opened as a picture. Try a JPEG or PNG.";
      }
      return uploadPhoto(image);
    });
  };

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <ManagerAvatar name={manager} size={88} sx={{ flexShrink: 0, opacity: busy ? 0.5 : 1 }} />
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
          <Button variant="contained" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Saving…" : "Upload a picture"}
          </Button>
          {own && (
            <Button variant="outlined" disabled={busy} onClick={() => void run(removePhoto)}>
              Remove
            </Button>
          )}
        </Stack>
        <Typography variant="body2" color="textSecondary">
          Shows next to your name all over the site. It&apos;s cropped to a square from the middle.
        </Typography>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label="Picture file"
          onChange={(e) => {
            picked(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </Stack>
      {error && (
        <Alert severity="error" sx={{ ml: "auto" }}>
          {error}
        </Alert>
      )}
    </Stack>
  );
}

function Password() {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!open)
    return (
      <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
        {done && <Alert severity="success">Your password is changed. Anywhere else you were logged in, you&apos;ll need the new one.</Alert>}
        <Button
          variant="outlined"
          onClick={() => {
            setOpen(true);
            setDone(false);
          }}
        >
          Reset password
        </Button>
      </Stack>
    );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await changePassword(current, next);
    setBusy(false);
    if ("error" in res) return setError(res.error);
    setCurrent("");
    setNext("");
    setOpen(false);
    setDone(true);
  };

  return (
    <Stack component="form" spacing={1.5} onSubmit={submit}>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        label="Current password"
        type="password"
        autoComplete="current-password"
        autoFocus
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        required
        fullWidth
        size="small"
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        required
        fullWidth
        size="small"
        helperText={`At least ${MIN_PASSWORD_LENGTH} characters. This logs you out everywhere else.`}
      />
      <Typography variant="body2" color="textSecondary">
        Forgot your current one? The commissioner can send you a reset link.
      </Typography>
      <Stack direction="row" sx={{ gap: 1 }}>
        <Button type="submit" variant="contained" disabled={busy || !current || next.length < MIN_PASSWORD_LENGTH}>
          Set new password
        </Button>
        <Button
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
        >
          Cancel
        </Button>
      </Stack>
    </Stack>
  );
}

export default function EditProfile({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <ResponsiveDialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="edit-profile-title">
      <DialogTitle id="edit-profile-title">Edit profile</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} divider={<Divider flexItem />} sx={{ pt: 0.5 }}>
          <Section title="Profile picture">
            <Picture manager={user.manager} />
          </Section>
          {NOTIFICATIONS_ON && (
            <Section title="Notifications">
              <NotificationSettings />
            </Section>
          )}
          <Section title="Colors">
            <ColorwayOptions />
          </Section>
          <Section title="Password">
            <Password />
          </Section>
          <Section title={`Logged in as ${user.manager}`}>
            <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
              {user.email}
            </Typography>
            <Button
              variant="outlined"
              color="error"
              onClick={() => {
                onClose();
                void logout();
              }}
            >
              Log out
            </Button>
          </Section>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Done</Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
