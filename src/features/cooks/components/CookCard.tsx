import type { CSSProperties, ReactNode, Ref } from "react";
import { Link } from "react-router";
import { AnimalSprite } from "../../../shared/catalog/AnimalSprite";
import { localName } from "../../../shared/catalog/localName";
import type { Cook } from "../api";
import { cookName } from "../cookName";
import { parseLocalDay } from "../localDay";
import { Flames } from "./Flames";
import styles from "./CookCard.module.css";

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
  const animal = cook.cut.chart.animal;
  return (
    <li ref={ref} style={style} className={styles.card}>
      <Link to={`/cooks/${cook.id}`} className={styles.link}>
        <AnimalSprite animal={animal} />
        <span className={styles.text}>
          <strong>{cookName(cook, language)}</strong>
          <span>
            {localName(cook.cut.names, language)} ·{" "}
            {localName(animal.names, language)}
          </span>
          <span>{cook.method}</span>
          <span className={styles.meta}>
            {cook.rating !== null && <Flames rating={cook.rating} />}
            <time dateTime={cook.last_cooked}>
              {new Intl.DateTimeFormat(language, {
                dateStyle: "medium",
              }).format(parseLocalDay(cook.last_cooked))}
            </time>
          </span>
        </span>
      </Link>
      {actions}
    </li>
  );
}
