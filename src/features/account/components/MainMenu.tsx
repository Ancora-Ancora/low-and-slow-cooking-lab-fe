import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSelector } from "../../../shared/i18n";
import { navigateTo } from "../../../shared/navigation";
import { unitsOf, type Units } from "../../../shared/units/units";
import { logout } from "../api";
import { useLanguage } from "../hooks/useLanguage";
import { useMe } from "../hooks/useMe";
import { useSetUnits } from "../hooks/useUnits";
import styles from "./MainMenu.module.css";

const UNITS: Units[] = ["metric", "us"];

export function MainMenu({ nav }: { nav?: ReactNode }) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { language, change } = useLanguage();
  const setUnits = useSetUnits();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const popoverId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  if (!me) return null;

  return (
    <div
      ref={rootRef}
      className={styles.menu}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggleRef.current?.focus();
        }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (
          open &&
          next instanceof Node &&
          !event.currentTarget.contains(next)
        ) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={toggleRef}
        type="button"
        className={styles.button}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={t("frame.menu")}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span aria-hidden="true">{"\u2261"}</span>
      </button>
      {open && (
        <div
          id={popoverId}
          className={styles.popover}
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest("a") !== null
            ) {
              setOpen(false);
            }
          }}
        >
          {nav}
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
