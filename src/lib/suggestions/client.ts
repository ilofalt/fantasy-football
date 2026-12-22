import type { Suggestion } from "./types";

const UNAVAILABLE = "The suggestion box isn't available right now.";

type Result<T> = (T & { error?: undefined }) | { error: string };

async function request<T>(
  path: string,
  pick: (data: Record<string, unknown>) => T,
  init?: RequestInit,
): Promise<Result<T>> {
  try {
    const res = await fetch(`/api/suggestions${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body ? { "content-type": "application/json" } : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
    return pick(data) as Result<T>;
  } catch {
    return { error: UNAVAILABLE };
  }
}

const suggestions = (data: Record<string, unknown>) => ({ suggestions: data.suggestions as Suggestion[] });

/** Commissioner only. */
export const fetchSuggestions = () => request("", suggestions);
export const submitSuggestion = (text: string) =>
  request("", () => ({}), { method: "POST", body: JSON.stringify({ text }) });
/** Commissioner only. */
export const deleteSuggestion = (id: string) =>
  request(`/${id}/delete`, suggestions, { method: "POST", body: JSON.stringify({}) });
