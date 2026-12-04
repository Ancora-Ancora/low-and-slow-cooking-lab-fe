import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router";
import type { components } from "../../../shared/api/schema";
import { localName } from "../../../shared/catalog/localName";
import { pickCutHref } from "../../../shared/catalog/pick";
import {
  rangeIn,
  toInput,
  unitSymbol,
  unitsOf,
  type MeasureField,
  type Units,
} from "../../../shared/units/units";
import type { Cook, CookingCreate, CutDetail } from "../api";
import {
  draftKey,
  dropDraft,
  saveDraft,
  useDraft,
  type FormDraft,
  type Values,
} from "../formDraft";
import {
  minutesOf,
  numberOf,
  serverErrors,
  timeTexts,
  validMinutes,
} from "../formValues";
import { useCooks, useCutForCook, useRecordCooking } from "../hooks/useCooks";
import { localToday } from "../localDay";
import { cookingOutcome, type Outcome, type Params } from "../outcome";
import { valueToSend, type Started } from "../storedValue";
import { OutcomeBox } from "./OutcomeBox";
import {
  FieldError,
  ParamsFields,
  type ParamErrors,
  type ParamField,
} from "./ParamsFields";
import { RatingInput } from "./RatingInput";
import styles from "./CookingFormPage.module.css";

type Me = components["schemas"]["Me"];
type Temperature = "cooking_temperature_c" | "core_temperature_c";

const TEMPERATURES: readonly Temperature[] = [
  "cooking_temperature_c",
  "core_temperature_c",
];

/** The fields a message can be shown under (the be's `loc` names). */
type ErrorField =
  | "cut_id"
  | "method"
  | Temperature
  | "cooking_time_min"
  | "weight_kg"
  | "day"
  | "notes"
  | "rating";

type Errors = Partial<Record<ErrorField, string>>;

const ERROR_FIELDS: readonly ErrorField[] = [
  "cut_id",
  "method",
  "cooking_temperature_c",
  "core_temperature_c",
  "cooking_time_min",
  "weight_kg",
  "day",
  "notes",
  "rating",
];

/** The cook the form starts from: the one asked for, else the latest cooked. */
function startingCook(
  cooks: Cook[],
  from: string | null,
  hasDraft: boolean,
): Cook | null {
  const asked = cooks.find((cook) => cook.id === from);
  if (asked) return asked;
  // A draft already holds what the user typed: it starts from no cook.
  if (hasDraft || from !== null) return null;
  return cooks.reduce<Cook | null>(
    (latest, cook) =>
      latest === null || cook.last_cooked >= latest.last_cooked ? cook : latest,
    null,
  );
}

/** What each numeric field started with: its text and the stored value. */
function startedOf(
  cook: Cook | null,
  units: Units,
): Partial<Record<Temperature, Started>> {
  const started: Partial<Record<Temperature, Started>> = {};
  for (const field of TEMPERATURES) {
    const stored = cook?.[field] ?? null;
    if (stored !== null) {
      started[field] = { text: String(toInput(field, stored, units)), stored };
    }
  }
  return started;
}

/** The inputs' starting strings: the cook's parameters, the rest empty. */
function startValues(
  cook: Cook | null,
  started: Partial<Record<Temperature, Started>>,
  today: string,
): Values {
  return {
    name: "",
    method: cook?.method ?? "",
    cooking_temperature_c: started.cooking_temperature_c?.text ?? "",
    core_temperature_c: started.core_temperature_c?.text ?? "",
    weight_kg: "",
    ...timeTexts(cook?.cooking_time_min ?? null),
    notes: "",
    last_cooked: today,
  };
}

/** Whether a text is a number inside the field's range in the user's units. */
function inRange(field: MeasureField, text: string, units: Units): boolean {
  const input = numberOf(text);
  const [min, max] = rangeIn(field, units);
  return input !== null && input >= min && input <= max;
}

/** The parameters the inputs hold, `null` until they are all valid. */
function readParams(
  values: Values,
  started: Partial<Record<Temperature, Started>>,
  units: Units,
): Params | null {
  const method = values.method.trim();
  const minutes = minutesOf(values);
  if (
    method === "" ||
    !validMinutes(minutes) ||
    !TEMPERATURES.every((field) => inRange(field, values[field], units))
  ) {
    return null;
  }
  return {
    method,
    cookingC: valueToSend(
      "cooking_temperature_c",
      values.cooking_temperature_c,
      started.cooking_temperature_c,
      units,
    ),
    coreC: valueToSend(
      "core_temperature_c",
      values.core_temperature_c,
      started.core_temperature_c,
      units,
    ),
    minutes,
  };
}

/** The parameters of the starting cook that the inputs now differ in. */
function changedFrom(
  cook: Cook | null,
  values: Values,
  started: Partial<Record<Temperature, Started>>,
  units: Units,
) {
  if (cook === null) return [];
  const typed = (field: Temperature) =>
    inRange(field, values[field], units)
      ? valueToSend(field, values[field], started[field], units)
      : null;
  const minutes = minutesOf(values);
  const outcome = cookingOutcome([cook], {
    method: values.method.trim(),
    cookingC: typed("cooking_temperature_c"),
    coreC: typed("core_temperature_c"),
    minutes: validMinutes(minutes) ? minutes : null,
  });
  return outcome.kind === "cook" ? outcome.differs : [];
}

interface CookingFormProps {
  cut: CutDetail;
  cooks: Cook[];
  from: string | null;
  /** What the user typed before "Change cut", in the user's current units. */
  draft: FormDraft | null;
}

function CookingForm({ cut, cooks, from, draft }: CookingFormProps) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const record = useRecordCooking();
  const id = useId();
  const language = i18n.language;
  const units = unitsOf(me);
  const [today] = useState(localToday);
  const [start] = useState(() =>
    startingCook(cooks, from ?? draft?.from ?? null, draft !== null),
  );
  const [started] = useState(() => startedOf(start, units));
  // An older draft may lack inputs: those start from the starting cook.
  const [values, setValues] = useState<Values>(() => ({
    ...startValues(start, started, today),
    ...draft?.values,
  }));
  const [rating, setRating] = useState(draft?.rating ?? null);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const cutName = localName(cut.names, language);
  const number = new Intl.NumberFormat(language);

  const params = readParams(values, started, units);
  const outcome: Outcome | null = params && cookingOutcome(cooks, params);
  const changed = changedFrom(start, values, started, units);

  let submitLabel = t("cooks.form.save");
  if (outcome?.kind === "session") {
    submitLabel = t("cooks.form.addSession", { number: outcome.cook.number });
  } else if (outcome?.kind === "cook") {
    submitLabel = t("cooks.form.createCook", { number: outcome.number });
  }

  function set(key: keyof Values) {
    return (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));
  }

  function range(field: MeasureField) {
    const [min, max] = rangeIn(field, units);
    return t("cooks.form.range", {
      min: number.format(min),
      max: number.format(max),
      unit: unitSymbol(field, units),
    });
  }

  function validate(): Errors {
    const found: Errors = {};
    if (values.method.trim() === "") {
      found.method = t("cooks.form.methodRequired");
    }
    const labels = {
      cooking_temperature_c: t("cooks.field.cookingTemperature"),
      core_temperature_c: t("cooks.field.coreTemperature"),
    };
    for (const field of TEMPERATURES) {
      if (numberOf(values[field]) === null) {
        found[field] = t("cooks.form.required", { label: labels[field] });
      } else if (!inRange(field, values[field], units)) {
        found[field] = range(field);
      }
    }
    if (!validMinutes(minutesOf(values))) {
      found.cooking_time_min = t("cooks.form.timeRange");
    }
    if (
      numberOf(values.weight_kg) !== null &&
      !inRange("weight_kg", values.weight_kg, units)
    ) {
      found.weight_kg = range("weight_kg");
    }
    if (!(values.last_cooked !== "" && values.last_cooked <= today)) {
      found.day = t("cooks.form.dayInvalid");
    }
    return found;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailed(false);
    const sent = readParams(values, started, units);
    if (Object.keys(found).length > 0 || sent === null) return;
    const body: CookingCreate = {
      cut_id: cut.id,
      method: sent.method,
      cooking_temperature_c: sent.cookingC!,
      core_temperature_c: sent.coreC!,
      cooking_time_min: sent.minutes!,
      day: values.last_cooked,
    };
    const weight = valueToSend("weight_kg", values.weight_kg, undefined, units);
    if (weight !== null) body.weight_kg = weight;
    if (values.notes.trim() !== "") body.notes = values.notes.trim();
    if (rating !== null) body.rating = rating;
    try {
      const recorded = await record.mutateAsync(body);
      dropDraft(draftKey());
      void navigate(`/cuts/${cut.id}?cook=${recorded.cook.number}`, {
        replace: true,
      });
    } catch (error) {
      const fromServer = serverErrors(error, ERROR_FIELDS);
      if (fromServer) setErrors(fromServer);
      else setFailed(true);
    }
  }

  const errorId = (field: ErrorField) => `${id}-${field}-error`;
  const described = (field: ErrorField) =>
    errors[field]
      ? { "aria-invalid": true, "aria-describedby": errorId(field) }
      : {};
  const paramErrors: ParamErrors = {
    method: errors.method,
    cooking_temperature_c: errors.cooking_temperature_c,
    core_temperature_c: errors.core_temperature_c,
    cooking_time_min: errors.cooking_time_min,
  };

  return (
    <section className={styles.page}>
      <h2>{t("cooks.form.titleNew")}</h2>
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <div className={styles.field}>
          <span className={styles.label}>{t("cooks.field.cut")}</span>
          <div className={styles.cut}>
            <span>
              <span>{cutName}</span>
              {" · "}
              <span>{localName(cut.chart.animal.names, language)}</span>
            </span>
            <Link
              className={styles.link}
              to={pickCutHref()}
              onClick={() =>
                saveDraft(draftKey(), {
                  values,
                  rating,
                  cutId: cut.id,
                  units,
                  ...(start ? { from: start.id } : {}),
                })
              }
            >
              {t("cooks.form.changeCut")}
            </Link>
          </div>
          <FieldError id={errorId("cut_id")} message={errors.cut_id} />
        </div>
        <ParamsFields
          values={values}
          onChange={(field: ParamField, value) =>
            setValues((current) => ({ ...current, [field]: value }))
          }
          changed={changed}
          units={units}
          errors={paramErrors}
        />
        <fieldset className={styles.group}>
          <legend className={styles.label}>
            {t("cooks.form.sessionGroup")}
          </legend>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor={`${id}-day`}>{t("cooks.form.day")}</label>
              <input
                id={`${id}-day`}
                className={styles.input}
                type="date"
                max={today}
                required
                value={values.last_cooked}
                onChange={set("last_cooked")}
                {...described("day")}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor={`${id}-weight`}>
                {t("cooks.form.withUnit", {
                  label: t("cooks.field.weight"),
                  unit: unitSymbol("weight_kg", units),
                })}
              </label>
              <input
                id={`${id}-weight`}
                className={styles.input}
                type="number"
                inputMode="decimal"
                min={rangeIn("weight_kg", units)[0]}
                max={rangeIn("weight_kg", units)[1]}
                step="any"
                value={values.weight_kg}
                onChange={set("weight_kg")}
                {...described("weight_kg")}
              />
            </div>
          </div>
          <FieldError id={errorId("day")} message={errors.day} />
          <FieldError id={errorId("weight_kg")} message={errors.weight_kg} />
          <RatingInput value={rating} onChange={setRating} />
          <FieldError id={errorId("rating")} message={errors.rating} />
          <div className={styles.field}>
            <label htmlFor={`${id}-notes`}>{t("cooks.field.notes")}</label>
            <textarea
              id={`${id}-notes`}
              className={styles.notes}
              maxLength={10000}
              rows={3}
              value={values.notes}
              onChange={set("notes")}
              {...described("notes")}
            />
            <FieldError id={errorId("notes")} message={errors.notes} />
          </div>
        </fieldset>
        <OutcomeBox
          outcome={outcome}
          params={params}
          cutName={cutName}
          units={units}
        />
        {failed && <p role="alert">{t("cooks.form.error")}</p>}
        <div>
          <button
            type="submit"
            className={styles.button}
            disabled={record.isPending}
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </section>
  );
}

/** Loads the cut and its cooks, then shows the form that starts from them. */
function CookingFormLoader({
  cutId,
  from,
  draft,
}: {
  cutId: string;
  from: string | null;
  draft: FormDraft | null;
}) {
  const { t } = useTranslation();
  const { data: cut } = useCutForCook(cutId);
  const cooks = useCooks({ cut: cutId, order: "last_cooked" });
  if (cooks.isError) return <p role="alert">{t("cooks.form.error")}</p>;
  if (!cut || !cooks.data || cooks.isPlaceholderData) return null;
  // The inputs hold values in the user's units: the caller keys by units.
  return <CookingForm cut={cut} cooks={cooks.data} from={from} draft={draft} />;
}

/** `/cooks/new?cut=<id>[&from=<cookId>]`: the cooking form (design D8). */
export function CookingFormPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const units = unitsOf(useOutletContext<Me>());
  const draft = useDraft(undefined, units);
  const cutId = params.get("cut") ?? draft?.cutId ?? null;
  if (cutId === null) {
    return (
      <section>
        <h2>{t("cooks.form.titleNew")}</h2>
        <p>{t("cooks.form.noCut")}</p>
        <Link
          className={styles.link}
          to={pickCutHref()}
          onClick={() => dropDraft(draftKey())}
        >
          {t("cooks.form.chooseCut")}
        </Link>
      </section>
    );
  }
  return (
    <CookingFormLoader
      key={`${cutId}-${units}`}
      cutId={cutId}
      from={params.get("from")}
      draft={draft}
    />
  );
}
