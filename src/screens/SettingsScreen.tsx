import { useState } from "react";
import { apiBase } from "../api";
import { LOCALE_LABELS, LOCALES, setLocale, t, type Locale } from "../i18n";
import type { Screen } from "../navigation";
import { describeLastCheck, formatCheckTime } from "../services/updateState";
import type { useUpdater } from "../services/updater";
import { prefersOriginalSound, setPrefersOriginalSound } from "../soundSetting";
import { APP_VERSION } from "../version";
import { Btn, Panel, inputClass } from "../ui";

export function SettingsScreen({
  locale,
  updater,
  go,
}: {
  locale: Locale;
  updater: ReturnType<typeof useUpdater>;
  go: (screen: Screen) => void;
}) {
  const [originalSound, setOriginalSound] = useState(prefersOriginalSound);
  const updateStatus = describeLastCheck(updater.lastCheck, updater.phase);
  const localeTag = locale === "zh" ? "zh-CN" : locale;

  return (
    <Panel>
      <h1 className="font-display m-0 text-[2rem] text-ekd-brown">{t("settings.title")}</h1>
      <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div className="grid gap-2 rounded-[10px] border border-ekd-brown/10 p-4">
        <p className="m-0 text-sm font-semibold">{t("settings.language")}</p>
        <p className="m-0 text-sm text-ekd-charcoal/65">{t("settings.languageHint")}</p>
        <select
          className={inputClass}
          value={locale}
          aria-label={t("settings.language")}
          onChange={(e) => setLocale(e.target.value as Locale)}
        >
          {LOCALES.map((code) => (
            <option key={code} value={code}>
              {LOCALE_LABELS[code]}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-start gap-3 rounded-[10px] border border-ekd-brown/10 p-4">
        <input
          type="checkbox"
          className="mt-1"
          checked={originalSound}
          onChange={(e) => {
            setOriginalSound(e.target.checked);
            setPrefersOriginalSound(e.target.checked);
          }}
        />
        <span>
          <strong className="block text-sm">Original sound</strong>
          <span className="text-sm text-ekd-charcoal/65">
            For music and instruments. Turns off noise and echo removal from your next meeting.
          </span>
        </span>
      </label>
      <div className="grid gap-2 rounded-[10px] border border-ekd-brown/10 p-4">
        <p className="m-0 text-sm font-semibold">{t("update.settingsTitle")}</p>
        <p className="m-0 text-sm text-ekd-charcoal/65">
          {t("update.currentVersion", { version: APP_VERSION })}
        </p>
        <p className="m-0 text-sm text-ekd-charcoal/65">
          {t(updateStatus.key as Parameters<typeof t>[0], updateStatus.params)}
          {updater.lastCheck
            ? ` · ${formatCheckTime(updater.lastCheck.at, localeTag)}`
            : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <Btn
            variant="secondary"
            disabled={updater.phase === "checking" || updater.phase === "downloading"}
            onClick={() => void updater.checkNow(true)}
          >
            {updater.phase === "checking" ? t("update.checking") : t("update.checkNow")}
          </Btn>
          {updater.phase === "available" ? (
            <Btn
              variant="primary"
              onClick={() => {
                updater.reopen();
                void updater.downloadUpdate();
              }}
            >
              {t("update.updateNow")}
            </Btn>
          ) : null}
          {updater.phase === "ready" ? (
            <Btn
              variant="primary"
              onClick={() => {
                updater.reopen();
                void updater.restartApp();
              }}
            >
              {t("update.restart")}
            </Btn>
          ) : null}
        </div>
      </div>
      </div>
      <p className="m-0 text-sm text-ekd-charcoal/55">
        API: {apiBase()}
      </p>
      <Btn className="w-fit" onClick={() => go("home")}>Done</Btn>
    </Panel>
  );
}
