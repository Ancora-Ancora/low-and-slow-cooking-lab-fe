import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Cut } from "../api";
import {
  pickedCutHref,
  type Pick as CutPick,
} from "../../../shared/catalog/pick";
import { localName } from "../../../shared/catalog/localName";
import styles from "./CutList.module.css";

/** The ordered cuts of a chart, each a link to its page, or to the cook form in pick mode. */
export function CutList({ cuts, pick }: { cuts: Cut[]; pick: CutPick | null }) {
  const { t, i18n } = useTranslation();
  return (
    <ul className={styles.list} aria-label={t("catalog.animal.cuts")}>
      {cuts.map((cut) => (
        <li key={cut.id}>
          <Link
            to={pick ? pickedCutHref(cut.id, pick) : `/cuts/${cut.id}`}
            className={styles.row}
          >
            {`${cut.number} · ${localName(cut.names, i18n.language)}`}
          </Link>
        </li>
      ))}
    </ul>
  );
}
