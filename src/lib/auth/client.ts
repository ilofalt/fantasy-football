export interface AuthUser {
  email: string;
  manager: string;
}

export type AuthResponse = { user: AuthUser | null; error?: undefined } | { user?: undefined; error: string };

const UNAVAILABLE = "Login isn't available right now.";

async function request(path: string, init?: RequestInit): Promise<AuthResponse> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      credentials: "same-origin",
      ...init,
      headers: init?.body ? { "content-type": "application/json" } : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
    return { user: data.user ?? null };
  } catch {
    // No backend (local dev, or not deployed yet): behave as logged out.
    return { error: UNAVAILABLE };
  }
}

const post = (path: string, body: unknown) => request(path, { method: "POST", body: JSON.stringify(body) });

export const fetchMe = () => request("me");
export const logIn = (email: string, password: string) => post("login", { email, password });
export const signUp = (email: string, password: string, manager: string) =>
  post("signup", { email, password, manager });
export const logOut = () => post("logout", {});
/** Sets a new password from a commissioner's reset link, and logs in. */
export const resetPassword = (token: string, password: string) => post("reset", { token, password });

async function call<T>(path: string, body: unknown): Promise<T | { error: string }> {
  try {
    const res = await fetch(`/api/auth/${path}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return res.ok ? (data as T) : { error: typeof data?.error === "string" ? data.error : UNAVAILABLE };
  } catch {
    return { error: UNAVAILABLE };
  }
}
/** Whose password a reset link sets (or why it can't be used). */
export const checkResetLink = (token: string) => call<{ manager: string }>("reset/check", { token });
/** Commissioner: a one-time link for a manager to set a new password. */
export const makeResetLink = (manager: string) =>
  call<{ manager: string; path: string; expiresAt: number }>("reset-link", { manager });
/** A logged-in manager's new password, with their current one. Logs them out everywhere else. */
export const changePassword = (current: string, password: string) =>
  call<{ user: AuthUser }>("password", { current, password });
