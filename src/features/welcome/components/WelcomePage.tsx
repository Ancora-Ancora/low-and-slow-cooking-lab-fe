import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { getLanguageChoice, useLanguageSwitch } from "../../../shared/i18n";
import { safeNext, signInHref } from "../signInHref";

export function WelcomePage() {
  const { t } = useTranslation();
  const { language } = useLanguageSwitch();
  const [params] = useSearchParams();
  const href = signInHref({
    next: safeNext(params.get("next")),
    language,
    choice: getLanguageChoice(),
  });
  return (
    <section>
      {params.get("signin") === "failed" && (
        <p role="alert">{t("welcome.signInFailed")}</p>
      )}
      <p>{t("welcome.intro")}</p>
      <a href={href}>{t("welcome.signIn")}</a>
    </section>
  );
}
