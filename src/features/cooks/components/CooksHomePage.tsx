import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { pickCutHref } from "../../../shared/catalog/pick";
import type { CookListOrder } from "../api";
import { useCooks } from "../hooks/useCooks";
import { readOrder, saveOrder } from "../orderChoice";
import { CookCard } from "./CookCard";
import styles from "./CooksHomePage.module.css";

const ORDERS = [
  ["custom", "cooks.home.order.custom"],
  ["last_cooked", "cooks.home.order.lastCooked"],
  ["rating", "cooks.home.order.rating"],
] as const satisfies readonly (readonly [CookListOrder, string])[];

export function CooksHomePage() {
  const { t, i18n } = useTranslation();
  const [order, setOrder] = useState(readOrder);
  const cooks = useCooks({ order });

  function choose(next: CookListOrder) {
    setOrder(next);
    saveOrder(next);
  }

  return (
    <section className={styles.page}>
      <fieldset className={styles.orders}>
        <legend>{t("cooks.home.order.label")}</legend>
        {ORDERS.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="cooks-order"
              checked={order === value}
              onChange={() => choose(value)}
            />
            {t(label)}
          </label>
        ))}
      </fieldset>
      {/* Task 15 adds the search field and the chips here. */}
      {cooks.isError && <p role="alert">{t("cooks.home.error")}</p>}
      {cooks.data?.length === 0 && (
        <div className={styles.empty}>
          <p>{t("cooks.home.empty")}</p>
          <Link to={pickCutHref()} className={styles.primary}>
            {t("cooks.home.newCook")}
          </Link>
        </div>
      )}
      {cooks.data && cooks.data.length > 0 && (
        <ul className={styles.list}>
          {cooks.data.map((cook) => (
            <CookCard key={cook.id} cook={cook} language={i18n.language} />
          ))}
        </ul>
      )}
      <Link to="/animals" className={styles.primary}>
        {t("cooks.home.browse")}
      </Link>
      {cooks.data && cooks.data.length > 0 && (
        <Link
          to={pickCutHref()}
          className={styles.fab}
          aria-label={t("cooks.home.newCook")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </Link>
      )}
    </section>
  );
}
