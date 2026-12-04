import { useTranslation } from "react-i18next";
import {
  formatDuration,
  formatMeasure,
  type MeasureField,
  type Units,
} from "../../../shared/units/units";
import { paramsOf, type Outcome, type Params, type ParamKey } from "../outcome";
import { paramsLine } from "../paramsLine";
import styles from "./OutcomeBox.module.css";

interface OutcomeBoxProps {
  /** `null` while the method or a parameter is missing or invalid. */
  outcome: Outcome | null;
  /** The parameters the outcome was computed for. */
  params: Params | null;
  cutName: string;
  units: Units;
  /**
   * The edit form's variant: it only says when saving joins another cook, and
   * shows nothing for a plain edit.
   */
  edit?: boolean;
}

const TEMPERATURE: Partial<Record<ParamKey, MeasureField>> = {
  cookingC: "cooking_temperature_c",
  coreC: "core_temperature_c",
};

/** Up to this many extra decimals are tried to tell two temperatures apart. */
const MAX_EXTRA_DECIMALS = 3;

/**
 * Two temperatures as shown, with the fewest extra decimals that make them
 * differ (design D7): 68 °C and 68.04 °C would both read "68 °C" otherwise.
 */
function temperaturePair(
  field: MeasureField,
  now: number | null,
  was: number | null,
  units: Units,
  locale: string,
  none: string,
): [string, string] {
  for (let extra = 0; extra <= MAX_EXTRA_DECIMALS; extra++) {
    const shown = (value: number | null) =>
      value === null ? none : formatMeasure(field, value, units, locale, extra);
    if (shown(now) !== shown(was) || extra === MAX_EXTRA_DECIMALS) {
      return [shown(now), shown(was)];
    }
  }
  return [none, none];
}

/** Saving an edit would give the cook the parameters of cook `number`. */
export function JoinBox({ number }: { number: number }) {
  const { t } = useTranslation();
  return (
    <div className={`${styles.box} ${styles.created}`} role="status">
      <strong>{t("cooks.outcome.joins", { number })}</strong>
      <p>{t("cooks.outcome.joinsDetail", { number })}</p>
    </div>
  );
}

/** What saving would do: add a session to a cook, or create a new one. */
export function OutcomeBox({
  outcome,
  params,
  cutName,
  units,
  edit = false,
}: OutcomeBoxProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;

  if (edit) {
    return outcome?.kind === "session" ? (
      <JoinBox number={outcome.cook.number} />
    ) : null;
  }

  if (outcome === null || params === null) {
    return (
      <div className={styles.box} role="status">
        <strong>{t("cooks.outcome.incomplete")}</strong>
      </div>
    );
  }

  const core = t("cooks.row.core");
  if (outcome.kind === "session") {
    const { cook } = outcome;
    return (
      <div className={styles.box} role="status">
        <strong>{t("cooks.outcome.session", { number: cook.number })}</strong>
        <p>
          {t("cooks.outcome.sessionDetail", {
            cut: cutName,
            method: cook.method,
            params: paramsLine(cook, units, { locale, core }),
            count: cook.session_count + 1,
          })}
        </p>
      </div>
    );
  }

  const { closest } = outcome;
  const changes =
    closest === null
      ? []
      : outcome.differs.map((key) => {
          const was = paramsOf(closest);
          const field = TEMPERATURE[key];
          let pair: [string, string];
          if (field) {
            const stored = (p: Params) =>
              key === "cookingC" ? p.cookingC : p.coreC;
            pair = temperaturePair(
              field,
              stored(params),
              stored(was),
              units,
              locale,
              t("cooks.outcome.none"),
            );
          } else if (key === "minutes") {
            const duration = (m: number | null) =>
              m === null ? t("cooks.outcome.none") : formatDuration(m);
            pair = [duration(params.minutes), duration(was.minutes)];
          } else {
            pair = [params.method.trim(), was.method];
          }
          return t("cooks.outcome.change", {
            what: t(`cooks.outcome.what.${key}`),
            now: pair[0],
            was: pair[1],
          });
        });
  return (
    <div className={`${styles.box} ${styles.created}`} role="status">
      <strong>{t("cooks.outcome.cook", { number: outcome.number })}</strong>
      {closest && (
        <p>
          {t("cooks.outcome.differs", {
            number: closest.number,
            changes: new Intl.ListFormat(locale, {
              style: "long",
              type: "conjunction",
            }).format(changes),
          })}
        </p>
      )}
    </div>
  );
}
