/** Parse `ekd-connect://auth/callback?access_token=…` (query preferred; hash accepted). */

export function parseAuthDeepLink(urlStr: string): string | null {
  let url: URL;
  try {
    url = new URL(urlStr);
  } catch {
    return null;
  }
  if (url.protocol !== "ekd-connect:") return null;
  // `ekd-connect://auth/callback` → host=auth, path=/callback
  const path = url.pathname.replace(/\/+$/, "") || "";
  const isAuthCallback =
    (url.hostname === "auth" && (path === "/callback" || path === "callback")) ||
    `${url.hostname}${path}` === "auth/callback";
  if (!isAuthCallback) return null;

  const fromQuery = url.searchParams.get("access_token")?.trim();
  if (fromQuery) return fromQuery;
  const hash = url.hash.replace(/^#/, "");
  if (!hash) return null;
  return new URLSearchParams(hash).get("access_token")?.trim() || null;
}

const NONCE_KEY = "ekd-connect.signin-nonce";
const NONCE_LIFETIME_MS = 10 * 60 * 1000;

/** Remember a one-time value for a sign-in this app is about to start. */
export function startSignIn(now = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(NONCE_KEY, JSON.stringify({ nonce, at: now }));
  return nonce;
}

/** The token from a sign-in link, only if it answers the sign-in this app started. */
export function acceptSignIn(urlStr: string, now = Date.now()): string | null {
  const token = parseAuthDeepLink(urlStr);
  if (!token) return null;
  const saved = localStorage.getItem(NONCE_KEY);
  if (!saved) return null;
  const { nonce, at } = JSON.parse(saved) as { nonce: string; at: number };
  if (now - at > NONCE_LIFETIME_MS) return null;
  if (new URL(urlStr).searchParams.get("nonce") !== nonce) return null;
  localStorage.removeItem(NONCE_KEY);
  return token;
}
