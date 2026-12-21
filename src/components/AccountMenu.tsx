"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import ResponsiveDialog from "./ResponsiveDialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemText from "@mui/material/ListItemText";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import { MANAGERS_BY_TEAM } from "@/content/managers";
import { useAuth } from "./AuthProvider";
import NotificationSwitch, { NotificationMenuItem } from "./NotificationSwitch";
import { useRecap } from "./WeeklyRecap";

type Mode = "login" | "signup";

/**
 * `compact`: on phones, everything folds into one round account button with a menu, so the header
 * fits on one line. `links` are extra pages listed in that menu (e.g. back to the league site).
 * `notifications` shows the switch for them.
 */
export default function AccountMenu({ compact = false, notifications = false, links = [] }: { compact?: boolean; notifications?: boolean; links?: { label: string; href: string }[] }) {
  const { user, ready, login, signup, logout, loginOpen: open, openLogin, closeLogin } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [manager, setManager] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recap = useRecap();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  if (!ready) return null;

  if (user) {
    const full = (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", display: compact ? { xs: "none", sm: "flex" } : "flex" }}>
        <span data-testid="greeting" style={{ whiteSpace: "nowrap" }}>
          Hi, {user.manager}
        </span>
        {recap.available && (
          <Button size="small" color="inherit" onClick={recap.openRecap}>
            Recap
          </Button>
        )}
        {notifications && <NotificationSwitch />}
        <Button size="small" color="inherit" onClick={() => logout()}>
          Log out
        </Button>
      </Stack>
    );
    if (!compact) return full;
    const close = () => setAnchor(null);
    return (
      <>
        {full}
        <Box sx={{ display: { xs: "block", sm: "none" } }}>
          <IconButton size="small" aria-label={`Account menu for ${user.manager}`} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>
            <Avatar sx={{ width: 30, height: 30, fontSize: "0.9rem", fontWeight: 700, bgcolor: "primary.main" }}>{user.manager.slice(0, 1).toUpperCase()}</Avatar>
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={close} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
            <MenuItem disabled sx={{ "&.Mui-disabled": { opacity: 1 } }}>
              <ListItemText primary={`Hi, ${user.manager}`} slotProps={{ primary: { sx: { fontWeight: 700 } } }} />
            </MenuItem>
            <Divider />
            {links.map((l) => (
              <MenuItem key={l.href} component="a" href={l.href} onClick={close}>
                {l.label}
              </MenuItem>
            ))}
            {recap.available && (
              <MenuItem
                onClick={() => {
                  close();
                  recap.openRecap();
                }}
              >
                Weekly recap
              </MenuItem>
            )}
            {notifications && <NotificationMenuItem />}
            <MenuItem
              onClick={() => {
                close();
                logout();
              }}
            >
              Log out
            </MenuItem>
          </Menu>
        </Box>
      </>
    );
  }

  const close = () => {
    closeLogin();
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = mode === "login" ? await login(email, password) : await signup(email, password, manager);
    setBusy(false);
    if (err) setError(err);
    else close();
  };

  return (
    <>
      <Button size="small" color="inherit" onClick={openLogin}>
        Log in
      </Button>
      <ResponsiveDialog open={open} onClose={close} fullWidth maxWidth="xs">
        <form onSubmit={submit}>
          <DialogTitle>
            <Tabs
              value={mode}
              onChange={(_, v: Mode) => {
                setMode(v);
                setError(null);
              }}
              variant="fullWidth"
            >
              <Tab value="login" label="Log in" />
              <Tab value="signup" label="Sign up" />
            </Tabs>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label="Password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                fullWidth
              />
              {mode === "signup" && (
                <TextField
                  select
                  label="Which manager are you?"
                  value={manager}
                  onChange={(e) => setManager(e.target.value)}
                  required
                  fullWidth
                >
                  {Object.values(MANAGERS_BY_TEAM).map((name) => (
                    <MenuItem key={name} value={name}>
                      {name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={busy}>
              {mode === "login" ? "Log in" : "Create account"}
            </Button>
          </DialogActions>
        </form>
      </ResponsiveDialog>
    </>
  );
}
