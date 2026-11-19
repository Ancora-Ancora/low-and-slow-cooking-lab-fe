import { useTranslation } from "react-i18next";
import { useWakeLock } from "../hooks/useWakeLock";
import styles from "./CookPage.module.css";

/** The "keep the screen on" switch of a cook's page; hidden without wake lock support. */
export function WakeLockToggle() {
  const { t } = useTranslation();
  const { state, setOn } = useWakeLock();
  if (state === "unsupported") return null;
  const checked = state !== "off" && state !== "unavailable";
  return (
    <div className={styles.wakeLock}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={styles.action}
        onClick={() => setOn(!checked)}
      >
        {t("cooks.wakeLock.label")}
      </button>
      {state === "unavailable" && (
        <span role="status">{t("cooks.wakeLock.unavailable")}</span>
      )}
    </div>
  );
}
