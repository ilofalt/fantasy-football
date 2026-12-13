import type { SuperlativesState } from "./types";

export type SuperlativesResponse = (SuperlativesState & { error?: undefined }) | { error: string };

const UNAVAILABLE = "Superlatives aren't available right now.";

async function request(path: string, body?: unknown): Promise<SuperlativesResponse> {
  try {
    const res = await fetch(`/api/superlatives${path}`, {
      credentials: "same-origin",
      ...(body === undefined
        ? {}
        : { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
    return data as SuperlativesState;
  } catch {
    return { error: UNAVAILABLE };
  }
}

export const fetchSuperlatives = () => request("");
/** `pick` null clears the vote. */
export const castVote = (award: string, pick: string | null) => request("/vote", { award, pick });
/** Commissioner only. */
export const setRevealed = (revealed: boolean) => request("/reveal", { revealed });
