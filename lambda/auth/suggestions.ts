import { randomBytes } from "node:crypto";
import { COMMISSIONER } from "../../src/content/managers";
import { MAX_SUGGESTION_LENGTH } from "../../src/lib/suggestions/types";
import type { AuthResult, AuthStore } from "./core";

// The suggestion box. Any logged-in manager can drop one in, signed with their
// name; only the commissioner can read (and remove) them.

const fail = (status: number, error: string): AuthResult => ({ status, body: { error } });
const COMMISSIONER_ONLY = "Only the commissioner can read the suggestion box.";

async function list(store: AuthStore): Promise<AuthResult> {
  const suggestions = (await store.listSuggestions()).sort((a, b) => b.createdAt - a.createdAt);
  return { status: 200, body: { suggestions } };
}

export async function listSuggestions(store: AuthStore, manager: string): Promise<AuthResult> {
  if (manager !== COMMISSIONER) return fail(403, COMMISSIONER_ONLY);
  return list(store);
}

export async function submitSuggestion(
  store: AuthStore,
  manager: string,
  input: { text?: unknown },
): Promise<AuthResult> {
  const text = typeof input.text === "string" ? input.text.trim() : "";
  if (!text) return fail(400, "Write a suggestion first.");
  if (text.length > MAX_SUGGESTION_LENGTH) {
    return fail(400, `Keep it under ${MAX_SUGGESTION_LENGTH} characters.`);
  }
  await store.createSuggestion({
    id: randomBytes(6).toString("hex"),
    text,
    from: manager,
    createdAt: Date.now(),
  });
  return { status: 200, body: { ok: true } };
}

export async function deleteSuggestion(store: AuthStore, manager: string, id: string): Promise<AuthResult> {
  if (manager !== COMMISSIONER) return fail(403, COMMISSIONER_ONLY);
  await store.deleteSuggestion(id);
  return list(store);
}
