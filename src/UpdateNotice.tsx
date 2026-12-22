import { t } from "./i18n";
import { formatBytes } from "./services/updateState";
import type { useUpdater } from "./services/updater";
import { Btn } from "./ui";

export function UpdateNotice({ updater }: { updater: ReturnType<typeof useUpdater> }) {
  if (!updater.noticeVisible) return null;
  return (
  <aside
    className={`update-card ${updater.phase === "error" ? "update-card--error" : ""}`}
    role="status"
    aria-live="polite"
  >
    <div className="update-card__head">
      <span className="update-card__badge" aria-hidden="true">
        ↑
      </span>
      <h2 className="update-card__title">
        {updater.phase === "downloading"
          ? t("update.downloadingTitle")
          : updater.phase === "ready"
            ? t("update.readyTitle")
            : updater.phase === "installing"
              ? t("update.installingTitle")
              : updater.phase === "error"
                ? t("update.errorTitle")
                : t("update.availableTitle", { version: updater.version })}
      </h2>
    </div>
    {updater.notes && updater.phase === "available" ? (
      <p className="update-card__notes">{updater.notes}</p>
    ) : null}
    {updater.phase === "downloading" ? (
      <>
        <progress
          className="update-card__progress"
          max={100}
          value={updater.progress.percent ?? undefined}
        />
        <p className="update-card__text">
          {updater.progress.percent != null
            ? `${updater.progress.percent}%`
            : formatBytes(updater.progress.downloaded)}
        </p>
      </>
    ) : null}
    {updater.phase === "ready" ? (
      <p className="update-card__text">{t("update.readyBody")}</p>
    ) : null}
    {updater.phase === "error" && updater.errorDetail ? (
      <p className="update-card__text">{updater.errorDetail}</p>
    ) : null}
    <div className="update-card__actions">
      {updater.phase === "available" ? (
        <>
          <Btn variant="ghost" className="!text-ekd-charcoal" onClick={() => updater.dismiss()}>
            {t("update.later")}
          </Btn>
          <Btn variant="primary" onClick={() => void updater.downloadUpdate()}>
            {t("update.updateNow")}
          </Btn>
        </>
      ) : null}
      {updater.phase === "ready" ? (
        <Btn variant="primary" onClick={() => void updater.restartApp()}>
          {t("update.restart")}
        </Btn>
      ) : null}
      {updater.phase === "error" ? (
        <>
          <Btn variant="ghost" className="!text-ekd-charcoal" onClick={() => updater.dismiss()}>
            {t("update.later")}
          </Btn>
          <Btn variant="primary" onClick={() => void updater.retry()}>
            {t("update.retry")}
          </Btn>
        </>
      ) : null}
    </div>
  </aside>
  );
}
