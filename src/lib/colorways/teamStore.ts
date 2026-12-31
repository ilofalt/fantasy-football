"use client";

import { useSyncExternalStore } from "react";

// The NFL team colorway this browser picked (src/lib/colorways/teams.ts), kept with its colors so a page
// can put it back without downloading the teams: a moment after the page loads, it lays the team's
// colors over Daylight or Night game. Small on purpose: it's in every page.

export interface TeamPick {
  /** "kc-dark". */
  id: string;
  /** "Chiefs dark". */
  name: string;
  /** The base colorway it's laid over. */
  mode: "light" | "dark";
  /** The phone's status bar. */
  bar: string;
  /** Its colors, for the html element while data-ff-team is its id. */
  css: string;
}

/**
 * A team's logo, from its id or a colorway's ("kc" or "kc-dark"): ESPN's version made for dark backgrounds,
 * which shows on every team's header, made `size` pixels square so it's a small download.
 */
export function teamLogo(id: string, size = 80) {
  const team = id.split("-")[0];
  return `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/${team === "was" ? "wsh" : team}.png&w=${size}&h=${size}`;
}

const KEY = "ff-team-colorway";
const STYLE_ID = "ff-team-colors";
const listeners = new Set<() => void>();
let current: TeamPick | null | undefined;

function read(): TeamPick | null {
  if (current !== undefined) return current;
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    current = p && typeof p.id === "string" && typeof p.css === "string" ? (p as TeamPick) : null;
  } catch {
    current = null;
  }
  return current;
}

/** Puts the picked team's colors on the page (or takes them off). */
function apply(p: TeamPick | null) {
  const html = document.documentElement;
  let style = document.getElementById(STYLE_ID);
  if (!p) {
    delete html.dataset.ffTeam;
    style?.remove();
    return;
  }
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== p.css) style.textContent = p.css;
  html.dataset.ffTeam = p.id;
}

/** Picks a team's colorway, or with null goes back to the league's colorways. */
export function setTeam(p: TeamPick | null) {
  current = p;
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  apply(p);
  listeners.forEach((l) => l());
}

/** Puts back the colorway picked on an earlier visit. */
export const restoreTeam = () => apply(read());

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The picked team colorway, or null. Null on the server and while the page starts. */
export const useTeam = () => useSyncExternalStore(subscribe, read, () => null);
