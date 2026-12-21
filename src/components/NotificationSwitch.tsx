"use client";

import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import { NOTIFICATIONS_ON } from "@/lib/notify/config";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** The server's key as the bytes every browser takes. */
const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function save(s: PushSubscription, off: boolean) {
  const j = s.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, off }),
  });
  if (!res.ok) throw new Error();
}

/** Whether this browser's notifications are on, and a way to switch them. */
function useNotifications() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!NOTIFICATIONS_ON || !supported()) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s && Notification.permission === "granted")).catch(() => {});
  }, []);

  const toggle = async () => {
    setError(null);
    // iPhones only offer notifications to a site that's been added to the Home Screen.
    if (!supported()) return setError(/iPad|iPhone|iPod/.test(navigator.userAgent) ? "Add the site to your Home Screen and turn them on there" : "This browser can't show notifications");
    setBusy(true);
    try {
      // Asked first: phones only allow it straight after a tap.
      if (!on && (await Notification.requestPermission()) !== "granted") return setError("Notifications are blocked in your settings");
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      if (on) {
        if (old) {
          await save(old, true);
          await old.unsubscribe();
        }
        setOn(false);
        return;
      }
      const res = await fetch("/api/push/key");
      if (!res.ok) throw new Error();
      const { key } = (await res.json()) as { key: string };
      const sub = old ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      await save(sub, false);
      setOn(true);
    } catch {
      setError("Couldn't change notifications. Try again");
    } finally {
      setBusy(false);
    }
  };
  return { busy, toggle, label: error ?? (on ? "Turn off notifications" : "Turn on notifications") };
}

/** Turns this browser's notifications on or off. Shows nothing while notifications are off for everyone. */
export default function NotificationSwitch() {
  const { busy, toggle, label } = useNotifications();
  if (!NOTIFICATIONS_ON) return null;
  return (
    <Button size="small" color="inherit" onClick={toggle} disabled={busy}>
      {label}
    </Button>
  );
}

/** The same switch in the phone's account menu. The menu stays open so the answer can be read. */
export function NotificationMenuItem() {
  const { busy, toggle, label } = useNotifications();
  if (!NOTIFICATIONS_ON) return null;
  return (
    <MenuItem onClick={toggle} disabled={busy} sx={{ whiteSpace: "normal", maxWidth: 280 }}>
      <ListItemText primary={label} />
    </MenuItem>
  );
}
