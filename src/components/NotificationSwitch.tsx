"use client";

import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import { NOTIFICATIONS_ON } from "@/lib/notify/config";
import { useSounds } from "./NotificationSound";

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** When to next ask someone to turn them on (NotificationPrompt): a time, or "never" once they've turned them off by hand. */
export const ASK_KEY = "ff-notifications-ask";
/** Asking could work here: this browser has them and they aren't blocked. */
export const canAsk = () => NOTIFICATIONS_ON && supported() && Notification.permission !== "denied";
/** Fired when they're switched, so every switch on the page agrees. */
const CHANGED = "ff-notifications-changed";

/** The server's key as the bytes every browser takes. */
const keyBytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** A problem worth showing as it is. */
class Problem extends Error {}

/** Tells the server about this browser. Turning on (or asking again) sends it a test; returns what its push service answered. */
async function save(s: PushSubscription, off: boolean): Promise<number> {
  const j = s.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, off }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; sent?: number };
  if (!res.ok) throw new Problem(`${body.error ?? "The site couldn't save this phone."} (${res.status})`);
  return body.sent ?? 0;
}

/** The page's service worker, which shows the notifications. */
async function worker(): Promise<ServiceWorkerRegistration> {
  const waited = new Promise<never>((_, no) =>
    setTimeout(() => no(new Problem("The app isn't ready yet. Close it, open it again and retry.")), 10_000),
  );
  return Promise.race([navigator.serviceWorker.ready, waited]);
}

/** Signs this browser up with its push service (Apple's, Google's...). One left over from before that won't work is replaced. */
async function signUp(reg: ServiceWorkerRegistration): Promise<PushSubscription> {
  const res = await fetch("/api/push/key");
  const { key, error } = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
  if (!res.ok || !key) throw new Problem(`${error ?? "The site didn't answer."} (${res.status})`);
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(key) };
  try {
    return await reg.pushManager.subscribe(options);
  } catch {
    try {
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      return await reg.pushManager.subscribe(options);
    } catch (err) {
      const e = err as Error;
      throw new Problem(`Your phone's notification service said no: ${e.name}${e.message ? `, ${e.message}` : ""}`);
    }
  }
}

/** Whether this browser's notifications are on (null until that's known), a way to switch them, and a test. */
export function useNotifications() {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!NOTIFICATIONS_ON || !supported()) return;
    const check = () =>
      navigator.serviceWorker.ready
        .then((r) => r.pushManager.getSubscription())
        .then((s) => setOn(!!s && Notification.permission === "granted"))
        .catch(() => {});
    check();
    window.addEventListener(CHANGED, check);
    return () => window.removeEventListener(CHANGED, check);
  }, []);

  const run = async (work: () => Promise<void>) => {
    setNote(null);
    // iPhones only offer notifications to a site that's been added to the Home Screen.
    if (!supported())
      return setNote(
        /iPad|iPhone|iPod/.test(navigator.userAgent)
          ? "Add the site to your Home Screen and turn them on there"
          : "This browser can't show notifications",
      );
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setNote(
        err instanceof Problem
          ? err.message
          : `Couldn't change notifications: ${(err as Error).message || "no answer"}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const turnOn = () =>
    run(async () => {
      // Asked first: phones only allow it straight after a tap.
      if ((await Notification.requestPermission()) !== "granted")
        throw new Problem("Notifications are blocked in your settings");
      const sub = await signUp(await worker());
      let sent: number;
      try {
        sent = await save(sub, false);
      } catch (err) {
        // The site doesn't know this phone, so don't let it look switched on.
        await sub.unsubscribe().catch(() => {});
        setOn(false);
        throw err;
      }
      setOn(true);
      window.dispatchEvent(new Event(CHANGED));
      setNote(
        sent >= 200 && sent < 300 ? "Test sent" : `They're on, but the test didn't go out (${sent || "no answer"})`,
      );
    });

  const turnOff = () =>
    run(async () => {
      const sub = await (await worker()).pushManager.getSubscription();
      if (sub) {
        await save(sub, true);
        await sub.unsubscribe();
      }
      setOn(false);
      try {
        localStorage.setItem(ASK_KEY, "never");
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event(CHANGED));
    });

  return { on, busy, note, turnOn, turnOff };
}

/** Turns this browser's notifications on or off. Shows nothing while notifications are off for everyone. */
export default function NotificationSwitch() {
  const { on, busy, note, turnOn, turnOff } = useNotifications();
  if (!NOTIFICATIONS_ON) return null;
  return (
    <Button size="small" color="inherit" onClick={on ? turnOff : turnOn} disabled={busy} title={note ?? undefined}>
      {note && !on ? note : on ? "Turn off notifications" : "Turn on notifications"}
    </Button>
  );
}

/**
 * The same switch in the phone's account menu, with a test, and a switch for the sounds they make while the
 * site is open (NotificationSound.tsx). The menu stays open so the answer can be read.
 */
export function NotificationMenuItem() {
  const { on, busy, note, turnOn, turnOff } = useNotifications();
  const sounds = useSounds();
  if (!NOTIFICATIONS_ON) return null;
  const sx = { whiteSpace: "normal", maxWidth: 300 };
  // A list, not a fragment: the menu moves the focus between its items.
  return [
    <MenuItem key="switch" onClick={on ? turnOff : turnOn} disabled={busy} sx={sx}>
      <ListItemText
        primary={on ? "Turn off notifications" : "Turn on notifications"}
        secondary={on ? undefined : note}
      />
    </MenuItem>,
    on && (
      <MenuItem key="test" onClick={turnOn} disabled={busy} sx={sx}>
        <ListItemText primary="Send a test notification" secondary={note} />
      </MenuItem>
    ),
    // For everyone: the banners make sounds with notifications off too.
    <MenuItem key="sounds" onClick={() => sounds.set(!sounds.on)} sx={sx}>
      <ListItemText
        primary={sounds.on ? "Turn off sounds" : "Turn on sounds"}
        secondary={sounds.on ? "Soundbites for touchdowns, mistakes, wins and more, while the site is open" : undefined}
      />
    </MenuItem>,
  ];
}
