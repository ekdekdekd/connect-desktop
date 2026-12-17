export const DEFAULT_DISPLAY_NAME = "Connect User";

const GUEST_DISPLAY_NAME_KEY = "ekd_connect_guest_display_name";

export function normalizeDisplayName(
  value: string | null | undefined,
  fallback = DEFAULT_DISPLAY_NAME,
): string {
  const name = value?.trim();
  return name || fallback;
}

export function getRememberedDisplayName(): string {
  return normalizeDisplayName(localStorage.getItem(GUEST_DISPLAY_NAME_KEY));
}

export function rememberDisplayName(value: string): void {
  localStorage.setItem(GUEST_DISPLAY_NAME_KEY, normalizeDisplayName(value));
}
