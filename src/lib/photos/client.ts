"use client";

import { useEffect, useSyncExternalStore } from "react";

// Managers' own profile pictures (lambda/auth/photos.ts), put up from Edit profile. The page asks once
// which managers have one, keeps the answer for next time so pictures show straight away, and points
// each avatar at its picture's address.

type Versions = Record<string, number>;

const KEY = "ff-photos";
const EMPTY: Versions = {};
let versions: Versions | null = null;
let asked = false;
const listeners = new Set<() => void>();

function set(next: Versions) {
  versions = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

function snapshot(): Versions {
  if (versions) return versions;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    versions = saved && typeof saved === "object" ? (saved as Versions) : EMPTY;
  } catch {
    versions = EMPTY;
  }
  return versions;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Asks the server which pictures there are, once per page load (or again with `again`). */
export function loadPhotos(again = false) {
  if ((asked && !again) || typeof fetch !== "function") return;
  asked = true;
  fetch("/api/photos", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { photos?: Versions } | null) => d?.photos && set(d.photos))
    .catch(() => {});
}

export const photoPath = (manager: string, version: number) =>
  `/api/photos/${encodeURIComponent(manager)}/${version}.jpg`;

/** The manager's own picture's address, or null if they haven't put one up. */
export function usePhoto(manager: string | null | undefined): string | null {
  const all = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  useEffect(() => loadPhotos(), []);
  const v = manager ? all[manager] : undefined;
  return manager && v ? photoPath(manager, v) : null;
}

async function send(path: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { photos?: Versions; error?: string };
    if (!res.ok) return data.error ?? "That didn't save. Try again.";
    if (data.photos) set(data.photos);
    return null;
  } catch {
    return "That didn't save. Check your connection and try again.";
  }
}

/** Saves a picture (a JPEG data URL) as yours. Returns an error message, or null. */
export const uploadPhoto = (image: string) => send("/api/photos", { image });
/** Takes your picture down. Returns an error message, or null. */
export const removePhoto = () => send("/api/photos/remove", {});

/** The side of the square a picture is shrunk to before it's sent. */
export const PHOTO_SIZE = 256;

/** A picture file, cropped to its middle square and shrunk to a small JPEG data URL. */
export async function squareJpeg(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("empty");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // a see-through PNG gets white behind it
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    );
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
