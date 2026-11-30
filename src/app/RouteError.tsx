import { useTranslation } from "react-i18next";
import { Link, useRouteError } from "react-router";
import { ApiError } from "../shared/api/errors";

export function RouteError() {
  const error = useRouteError();
  const { t } = useTranslation();
  return (
    <section>
      <h2>{t("routeError.title")}</h2>
      {error instanceof ApiError && (
        <p>{[error.status, error.title].filter(Boolean).join(" ")}</p>
      )}
      <Link to="/">{t("routeError.back")}</Link>
    </section>
  );
}
