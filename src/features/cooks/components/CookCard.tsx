import type { CSSProperties, ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";
import { Link, useOutletContext } from "react-router";
import { AnimalSprite } from "../../../shared/catalog/AnimalSprite";
import { localName } from "../../../shared/catalog/localName";
import type { components } from "../../../shared/api/schema";
import { unitsOf } from "../../../shared/units/units";
import type { Cook } from "../api";
import { cookName } from "../cookName";
import { paramsLine } from "../paramsLine";
import { formatSessionDay } from "../sessionDay";
import { Flames } from "./Flames";
import styles from "./CookCard.module.css";

type Me = components["schemas"]["Me"];

/**
 * One cook of the home; `actions` sits beside the link, not inside it.
 * `ref` and `style` reach the `<li>`, for a sortable list to move it.
 */
export function CookCard({
  cook,
  language,
  actions,
  ref,
  style,
}: {
  cook: Cook;
  language: string;
  actions?: ReactNode;
  ref?: Ref<HTMLLIElement>;
  style?: CSSProperties;
}) {
  const { t } = useTranslation();
  const units = unitsOf(useOutletContext<Me>());
  const animal = cook.cut.chart.animal;
  const params = paramsLine(cook, units, {
    locale: language,
    core: t("cooks.row.core"),
  });
  return (
    <li ref={ref} style={style} className={styles.card}>
      <Link
        to={`/cuts/${encodeURIComponent(cook.cut.id)}?cook=${cook.number}`}
        className={styles.link}
      >
        <AnimalSprite animal={animal} />
        <span className={styles.text}>
          <strong>{cookName(cook, language)}</strong>
          <span>
            {localName(cook.cut.names, language)} ·{" "}
            {localName(animal.names, language)}
          </span>
          <span>{[params, cook.method].filter(Boolean).join(" · ")}</span>
          <span className={styles.meta}>
            <span>
              {t("cooks.row.sessions", { count: cook.session_count })}
            </span>
            {cook.rating !== null && <Flames rating={cook.rating} />}
            <time dateTime={cook.last_cooked}>
              {formatSessionDay(cook.last_cooked, language)}
            </time>
          </span>
        </span>
      </Link>
      {actions}
    </li>
  );
}
