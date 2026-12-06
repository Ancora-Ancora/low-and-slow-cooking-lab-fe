import { useTranslation } from "react-i18next";
import { Link, useNavigate, useOutletContext, useParams } from "react-router";
import { ApiError } from "../../../shared/api/errors";
import type { components } from "../../../shared/api/schema";
import { localName } from "../../../shared/catalog/localName";
import { formatMeasure, unitsOf } from "../../../shared/units/units";
import type { CookDetail, CookingSession } from "../api";
import { useCook, useDeleteSession } from "../hooks/useCooks";
import { parseLocalDay } from "../localDay";
import { paramsLine } from "../paramsLine";
import { Flames } from "./Flames";
import styles from "./SessionPage.module.css";

type Me = components["schemas"]["Me"];

interface SessionViewProps {
  cook: CookDetail;
  session: CookingSession;
}

function SessionView({ cook, session }: SessionViewProps) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const language = i18n.language;
  const units = unitsOf(me);
  const cutHref = `/cuts/${cook.cut.id}`;
  const remove = useDeleteSession(cook.id, session.id, (result) => {
    void navigate(
      result.cook_deleted ? cutHref : `${cutHref}?cook=${cook.number}`,
      {
        replace: true,
      },
    );
  });
  const day = new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(
    parseLocalDay(session.day),
  );
  const params = paramsLine(cook, units, {
    locale: language,
    core: t("cooks.row.core"),
  });
  const none = t("cooks.session.none");

  function removeSession() {
    const message =
      cook.sessions.length === 1
        ? t("cooks.session.confirmDeleteOnly", { number: cook.number })
        : t("cooks.session.confirmDelete");
    if (!window.confirm(message)) return;
    remove.mutate();
  }

  return (
    <section className={styles.page}>
      <nav aria-label={t("cooks.session.path")}>
        <ol className={styles.path}>
          <li>
            <Link to={cutHref}>{localName(cook.cut.names, language)}</Link>
          </li>
          <li aria-hidden="true">{` ${t("cooks.session.separator")} `}</li>
          <li>
            <Link to={`${cutHref}?cook=${cook.number}`}>
              {t("cooks.row.number", { number: cook.number })}
            </Link>
          </li>
          <li aria-hidden="true">{` ${t("cooks.session.separator")} `}</li>
          <li aria-current="page">{day}</li>
        </ol>
      </nav>
      <h2>{day}</h2>
      <dl className={styles.facts}>
        <dt>{t("cooks.session.cook")}</dt>
        <dd>
          {params === ""
            ? t("cooks.session.cookValueBare", {
                number: cook.number,
                method: cook.method,
              })
            : t("cooks.session.cookValue", {
                number: cook.number,
                method: cook.method,
                params,
              })}
        </dd>
        <dt>{t("cooks.field.weight")}</dt>
        <dd>
          {session.weight_kg === null
            ? none
            : formatMeasure("weight_kg", session.weight_kg, units, language)}
        </dd>
        <dt>{t("cooks.field.rating")}</dt>
        <dd>
          {session.rating === null ? none : <Flames rating={session.rating} />}
        </dd>
        <dt>{t("cooks.field.notes")}</dt>
        <dd className={styles.notes}>{session.notes ?? none}</dd>
      </dl>
      <div className={styles.actions}>
        <Link
          className={styles.action}
          to={`/cooks/${cook.id}/sessions/${session.id}/edit`}
        >
          {t("cooks.session.edit")}
        </Link>
        <button
          type="button"
          className={styles.action}
          disabled={remove.isPending}
          onClick={removeSession}
        >
          {t("cooks.session.delete")}
        </button>
      </div>
      {remove.isError && <p role="alert">{t("cooks.session.error")}</p>}
    </section>
  );
}

/**
 * `/cooks/:cookId/sessions/:sessionId`: one session with its cook's
 * parameters. An unknown session is a 404 for the route error page.
 */
export function SessionPage() {
  const { cookId = "", sessionId = "" } = useParams();
  const { data: cook } = useCook(cookId);
  if (!cook) return null;
  const session = cook.sessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, { title: "Not Found" });
  return <SessionView cook={cook} session={session} />;
}
