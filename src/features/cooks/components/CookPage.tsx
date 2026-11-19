import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useOutletContext, useParams } from "react-router";
import type { components } from "../../../shared/api/schema";
import { localName } from "../../../shared/catalog/localName";
import {
  formatDuration,
  formatMeasure,
  type MeasureField,
} from "../../../shared/units/units";
import type { Cook } from "../api";
import { cookName } from "../cookName";
import { useCook, useDeleteCook, useUpdateCook } from "../hooks/useCooks";
import { CookedAgainDialog } from "./CookedAgainDialog";
import { Flames } from "./Flames";
import { WakeLockToggle } from "./WakeLockToggle";
import styles from "./CookPage.module.css";

type Me = components["schemas"]["Me"];

const MEASURES = [
  ["cooking_temperature_c", "cooks.field.cookingTemperature"],
  ["core_temperature_c", "cooks.field.coreTemperature"],
  ["weight_kg", "cooks.field.weight"],
] as const satisfies readonly (readonly [MeasureField & keyof Cook, string])[];

/** An ISO day as a local date: `new Date("2026-11-15")` would be UTC. */
function localDay(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function CookView({ cook }: { cook: Cook }) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const [again, setAgain] = useState(false);
  const update = useUpdateCook(cook.id);
  const remove = useDeleteCook(cook.id, () => void navigate("/"));
  const language = i18n.language;
  const name = cookName(cook, language);

  function removeCook() {
    if (!window.confirm(t("cooks.page.confirmDelete"))) return;
    remove.mutate();
  }

  return (
    <section>
      <h2>{name}</h2>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.action}
          aria-pressed={cook.favorite}
          disabled={update.isPending}
          onClick={() => update.mutate({ favorite: !cook.favorite })}
        >
          {t("cooks.page.favorite")}
        </button>
        <button
          type="button"
          className={styles.action}
          onClick={() => setAgain(true)}
        >
          {t("cooks.page.cookedAgain")}
        </button>
        <Link className={styles.action} to={`/cooks/${cook.id}/edit`}>
          {t("cooks.page.edit")}
        </Link>
        <button
          type="button"
          className={styles.action}
          disabled={remove.isPending}
          onClick={removeCook}
        >
          {t("cooks.page.delete")}
        </button>
      </div>
      <WakeLockToggle />
      <CookedAgainDialog
        cook={cook}
        open={again}
        onClose={() => setAgain(false)}
      />
      {(update.isError || remove.isError) && (
        <p role="alert">{t("cooks.page.error")}</p>
      )}
      <dl className={styles.facts}>
        <dt>{t("cooks.field.cut")}</dt>
        <dd>
          <Link to={`/cuts/${cook.cut.id}`}>
            {localName(cook.cut.names, language)}
          </Link>
        </dd>
        <dt>{t("cooks.field.animal")}</dt>
        <dd>{localName(cook.cut.chart.animal.names, language)}</dd>
        <dt>{t("cooks.field.method")}</dt>
        <dd>{cook.method}</dd>
        {MEASURES.map(([field, label]) => {
          const value = cook[field];
          return (
            value !== null && (
              <div key={field} style={{ display: "contents" }}>
                <dt>{t(label)}</dt>
                <dd>{formatMeasure(field, value, me.units, language)}</dd>
              </div>
            )
          );
        })}
        {cook.cooking_time_min !== null && (
          <>
            <dt>{t("cooks.field.time")}</dt>
            <dd>{formatDuration(cook.cooking_time_min)}</dd>
          </>
        )}
        {cook.rating !== null && (
          <>
            <dt>{t("cooks.field.rating")}</dt>
            <dd>
              <Flames rating={cook.rating} />
            </dd>
          </>
        )}
        <dt>{t("cooks.field.lastCooked")}</dt>
        <dd>
          {new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(
            localDay(cook.last_cooked),
          )}
        </dd>
      </dl>
      {cook.notes !== null && (
        <>
          <h3>{t("cooks.field.notes")}</h3>
          <p className={styles.notes}>{cook.notes}</p>
        </>
      )}
    </section>
  );
}

/** `/cooks/:cookId`: one cook with its measures, rating and notes. */
export function CookPage() {
  const { cookId = "" } = useParams();
  const { data: cook } = useCook(cookId);
  if (!cook) return null;
  return <CookView key={cook.id} cook={cook} />;
}
