import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { Pick as CutPick } from "../../../shared/catalog/pick";
import styles from "./PickBanner.module.css";

/** Says that a cut is being picked, with a way back to the cook form or the home. */
export function PickBanner({ pick }: { pick: CutPick }) {
  const { t } = useTranslation();
  const back = pick.cook ? `/cooks/${encodeURIComponent(pick.cook)}/edit` : "/";
  return (
    <div className={styles.banner} role="status">
      <span>{t("catalog.pick.banner")}</span>
      <Link to={back} className={styles.cancel}>
        {t("catalog.pick.cancel")}
      </Link>
    </div>
  );
}
