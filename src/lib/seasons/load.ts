import { useEffect, useState } from "react";
import { seasonRecaps } from "@/content/previousSeasons";
import { SEASON } from "@/lib/season/config";
import { currentSeason, type CurrentMoves } from "./current";
import type { SeasonData } from "./types";

// The seasons' lineups, fetched only when a page that uses them opens, and once a visit.

const cache = new Map<string, Promise<unknown>>();

function once<T>(key: string, get: () => Promise<T>): Promise<T> {
  const hit = cache.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const load = get();
  cache.set(key, load);
  // A failed load isn't kept, so opening the page again asks again.
  load.catch(() => cache.delete(key));
  return load;
}

const json = async <T>(file: string): Promise<T> => {
  const r = await fetch(`/seasons/${file}.json`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

/** A finished season. */
export const loadSeason = (year: number) => once(String(year), () => json<SeasonData>(String(year)));

/** This season's draft, pickups, drops and trades. */
export const loadMoves = () =>
  once("moves", async () => {
    const [{ trades }, moves] = await Promise.all([import("@/content/trades"), json<CurrentMoves>(`${SEASON}-moves`)]);
    return { trades, moves };
  });

const loadCurrent = () =>
  once("current", async () => {
    const [{ weeklyData }, { trades, moves }] = await Promise.all([import("@/content/weekly"), loadMoves()]);
    return currentSeason(weeklyData, trades, moves);
  });

/** Every season, newest first, with the one being played through its last final week. */
export const loadEverySeason = () =>
  once("every", () => {
    const past = seasonRecaps.map((s) => s.year);
    return Promise.all([...(past.includes(SEASON) ? [] : [loadCurrent()]), ...past.map(loadSeason)]);
  });

/** Null while it's loading, "failed" if it couldn't. */
export function useEverySeason(): SeasonData[] | null | "failed" {
  const [seasons, setSeasons] = useState<SeasonData[] | null | "failed">(null);
  useEffect(() => {
    let gone = false;
    loadEverySeason().then(
      (d) => !gone && setSeasons(d),
      () => !gone && setSeasons("failed"),
    );
    return () => {
      gone = true;
    };
  }, []);
  return seasons;
}
