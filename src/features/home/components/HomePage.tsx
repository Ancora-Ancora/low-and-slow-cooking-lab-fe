import { useTranslation } from "react-i18next";
import { useOutletContext } from "react-router";
import type { components } from "../../../shared/api/schema";

type Me = components["schemas"]["Me"];

export function HomePage() {
  const { t } = useTranslation();
  const me = useOutletContext<Me>();
  return (
    <section>
      <h2>{t("home.greeting", { name: me.display_name })}</h2>
      <p>{t("home.empty")}</p>
    </section>
  );
}
