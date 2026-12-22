import type { ReactNode } from "react";
import type { Locale } from "./i18n";
import { LOCALE_LABELS, LOCALES, t } from "./i18n";
import type { Screen } from "./navigation";

const NAV_ITEMS = [
  { id: "home", label: "nav.home", icon: "home" },
  { id: "meetings", label: "nav.meetings", icon: "meetings" },
  { id: "join", label: "nav.join", icon: "join" },
  { id: "schedule", label: "nav.schedule", icon: "calendar" },
  { id: "settings", label: "nav.settings", icon: "settings" },
] as const satisfies readonly {
  id: Screen;
  label: "nav.home" | "nav.meetings" | "nav.join" | "nav.schedule" | "nav.settings";
  icon: string;
}[];

function NavIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    meetings: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /><path d="m10 13 5 2-5 2z" /></>,
    join: <><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.4.8l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.4-.8l-1.7.7-1.4-2.4L8 15a8 8 0 0 1 0-1.7l-1.5-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.4-.8l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.4.8l1.7-.7 1.4 2.4-1.5 1.1a8 8 0 0 1 0 1.7Z" /></>,
  };

  return (
    <svg
      aria-hidden="true"
      className="size-[18px] shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
    >
      {paths[name]}
    </svg>
  );
}

export function AppSidebar({
  screen,
  signedIn,
  displayName,
  locale,
  onNavigate,
  onSignOut,
  onLocaleChange,
}: {
  screen: Screen;
  signedIn: boolean;
  displayName: string;
  locale: Locale;
  onNavigate: (screen: Screen) => void;
  onSignOut: () => void;
  onLocaleChange: (locale: Locale) => void;
}) {
  const initials = displayName.trim().slice(0, 1).toUpperCase() || "G";

  return (
    <aside className="flex w-[72px] shrink-0 flex-col overflow-y-auto border-e border-white/10 bg-ekd-navy px-3 py-4 md:w-[232px] text-white">
      <button
        type="button"
        className="mb-6 flex items-center gap-3 rounded-lg py-1.5 md:px-2 text-left text-white hover:bg-white/5"
        onClick={() => onNavigate("home")}
      >
        <img
          src="/logo-small.webp"
          alt=""
          width={42}
          height={42}
          className="size-[42px] shrink-0 rounded-lg bg-white/95 p-0.5 object-contain"
        />
        <span className="hidden min-w-0 md:block">
          <strong className="block truncate font-display text-base leading-tight">EKD Connect</strong>
          <span className="mt-1 block text-[11px] leading-tight text-white/60">
            Where everyone has a place
          </span>
        </span>
      </button>

      <nav className="grid gap-1" aria-label="Primary">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-semibold transition-colors ${
              screen === item.id
                ? "bg-white/12 text-white"
                : "text-white/70 hover:bg-white/7 hover:text-white"
            }`}
            title={t(item.label)}
            aria-label={t(item.label)}
            aria-current={screen === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            {screen === item.id ? (
              <span className="absolute inset-y-2 left-0 w-[3px] rounded-e bg-ekd-gold" />
            ) : null}
            <NavIcon name={item.icon} />
            <span className="hidden md:inline">{t(item.label)}</span>
          </button>
        ))}
      </nav>

      <div className="mt-auto grid gap-3 border-t border-white/10 pt-4">
        <label className="hidden gap-1.5 text-[11px] md:grid md:px-1 font-semibold text-white/55">
          <span className="hidden md:inline">{t("settings.language")}</span>
          <select
            className="min-h-9 w-full rounded-md border border-white/15 bg-white/5 px-2 text-xs font-medium text-white"
            value={locale}
            aria-label={t("settings.language")}
            onChange={(event) => onLocaleChange(event.target.value as Locale)}
          >
            {LOCALES.map((code) => (
              <option key={code} value={code} className="bg-ekd-navy text-white">
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </label>

        <div className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/12 text-xs font-bold text-ekd-light-gold">
            {initials}
          </span>
          <span className="hidden min-w-0 flex-1 md:block">
            <span className="block truncate text-xs font-semibold">{displayName}</span>
            <span className="block text-[10px] text-white/55">
              {signedIn ? "Signed in" : "Guest"}
            </span>
          </span>
        </div>

        {signedIn ? (
          <button
            type="button"
            className="rounded-md py-1.5 text-center text-xs md:px-2 md:text-left font-semibold text-white/65 hover:bg-white/7 hover:text-white"
            onClick={onSignOut}
          >
            {t("nav.signOut")}
          </button>
        ) : (
          <button
            type="button"
            className="rounded-md py-1.5 text-center text-xs md:px-2 md:text-left font-semibold text-ekd-light-gold hover:bg-white/7"
            onClick={() => onNavigate("auth")}
          >
            {t("nav.signIn")}
          </button>
        )}
      </div>
    </aside>
  );
}
