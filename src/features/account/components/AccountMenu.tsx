import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../../../shared/i18n";
import { navigateTo } from "../../../shared/navigation";
import { unitsOf, type Units } from "../../../shared/units/units";
import { logout } from "../api";
import { useLanguage } from "../hooks/useLanguage";
import { useMe } from "../hooks/useMe";
import { useSetUnits } from "../hooks/useUnits";
import styles from "./AccountMenu.module.css";

const UNITS: Units[] = ["metric", "us"];

export function AccountMenu() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { language, change } = useLanguage();
  const setUnits = useSetUnits();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const popoverId = useId();

  if (!me) return null;

  return (
    <div className={styles.menu}>
      <button
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={t("account.menu")}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span aria-hidden="true">{"\u2261"}</span>
      </button>
      {open && (
        <div id={popoverId} className={styles.popover}>
          <p className={styles.name}>{me.display_name}</p>
          <LanguageSelector value={language} onChange={change} />
          <div role="radiogroup" aria-label={t("account.units.label")}>
            {UNITS.map((units) => (
              <label key={units}>
                <input
                  type="radio"
                  name="units"
                  checked={unitsOf(me) === units}
                  onChange={() => {
                    setUnits.mutate(units);
                  }}
                />
                {t(`account.units.${units}`)}
              </label>
            ))}
          </div>
          {setUnits.isError && (
            <p role="alert">{t("account.units.saveFailed")}</p>
          )}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              logout().then(
                ({ redirect_to }) => {
                  navigateTo(redirect_to);
                },
                () => {
                  setFailed(true);
                },
              );
            }}
          >
            {t("account.signOut")}
          </button>
          {failed && <p role="alert">{t("account.signOutFailed")}</p>}
        </div>
      )}
    </div>
  );
}
