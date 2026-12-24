import { t } from "./i18n";
import { formatBytes } from "./services/updateState";
import type { useUpdater } from "./services/updater";
import { Btn } from "./ui";

export function UpdateNotice({
  updater,
  onUpdate,
}: {
  updater: ReturnType<typeof useUpdater>;
  onUpdate: () => void;
}) {
  if (!updater.noticeVisible) return null;
  const { phase, progress } = updater;
  const message =
    phase === "downloading"
      ? `${t("update.downloadingTitle")} ${
          progress.percent != null ? `${progress.percent}%` : formatBytes(progress.downloaded)
        }`
      : phase === "ready"
        ? t("update.readyBody")
        : phase === "installing"
          ? t("update.installingTitle")
          : phase === "error"
            ? `${t("update.errorTitle")}: ${updater.errorDetail}`
            : `${t("update.bannerAvailable", { version: updater.version })} ${updater.notes}`;
  const tap =
    phase === "available"
      ? onUpdate
      : phase === "ready"
        ? () => void updater.restartApp()
        : phase === "error"
          ? () => void updater.retry()
          : undefined;
  const action =
    phase === "available"
      ? t("update.updateNow")
      : phase === "ready"
        ? t("update.restart")
        : phase === "error"
          ? t("update.retry")
          : null;

  return (
    <aside
      className={`update-banner ${phase === "error" ? "update-banner--error" : ""}`}
      role="status"
    >
      <button type="button" className="update-banner__track" onClick={tap} disabled={!tap}>
        {/* Only a new version scrolls; progress has to stay readable. */}
        <span className={phase === "available" ? "update-banner__scroll" : undefined}>
          {message}
        </span>
      </button>
      {action ? (
        <Btn variant="primary" onClick={tap}>
          {action}
        </Btn>
      ) : null}
      {phase === "available" || phase === "error" ? (
        <Btn variant="ghost" className="!text-ekd-charcoal" onClick={() => updater.dismiss()}>
          {t("update.later")}
        </Btn>
      ) : null}
    </aside>
  );
}
