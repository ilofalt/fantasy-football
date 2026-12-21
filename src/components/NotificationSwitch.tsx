"use client";

import { useEffect, useState } from "react";
import Button from "@mui/material/Button";
import { NOTIFICATIONS_ENABLED } from "@/lib/notify/config";

/** Turns this browser's notifications on or off. Shows nothing while notifications are switched off for everyone. */
export default function NotificationSwitch() {
  const [on, setOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!NOTIFICATIONS_ENABLED || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s)).catch(() => {});
  }, []);
  if (!NOTIFICATIONS_ENABLED) return null;

  const toggle = async () => {
    setError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      const save = async (s: PushSubscription, off: boolean) => {
        const j = s.toJSON();
        const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth, off }) });
        if (!res.ok) throw new Error();
      };
      if (old) {
        await save(old, true);
        await old.unsubscribe();
        setOn(false);
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") return setError("Notifications are blocked in this browser's settings.");
      const { key } = await (await fetch("/api/push/key")).json();
      await save(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }), false);
      setOn(true);
    } catch {
      setError("Couldn't change notifications. Try again.");
    }
  };
  return (
    <Button size="small" color="inherit" onClick={toggle} title={error ?? undefined}>
      {error ?? (on ? "Notifications on" : "Turn on notifications")}
    </Button>
  );
}
