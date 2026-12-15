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
