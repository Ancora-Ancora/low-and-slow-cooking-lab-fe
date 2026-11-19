import { useTranslation } from "react-i18next";
import { Link, useOutletContext } from "react-router";
import type { components } from "../../../shared/api/schema";
import styles from "./HomePage.module.css";

type Me = components["schemas"]["Me"];

export function HomePage() {
  const { t } = useTranslation();
  const me = useOutletContext<Me>();
  return (
    <section className={styles.page}>
      <h2>{t("home.greeting", { name: me.display_name })}</h2>
      <p>{t("home.empty")}</p>
      <Link to="/animals" className={styles.browse}>
        {t("home.browse")}
      </Link>
    </section>
  );
}
