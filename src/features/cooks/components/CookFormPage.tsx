import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router";
import { ApiError } from "../../../shared/api/errors";
import type { components } from "../../../shared/api/schema";
import { localName } from "../../../shared/catalog/localName";
import { pickCutHref } from "../../../shared/catalog/pick";
import {
  inputStep,
  rangeIn,
  toInput,
  toStored,
  unitSymbol,
  unitsOf,
  type MeasureField,
  type Units,
} from "../../../shared/units/units";
import type { Cook, CookingCreate, CookUpdate, CutDetail } from "../api";
import {
  useCook,
  useCookFacets,
  useRecordCooking,
  useCutForCook,
  useUpdateCook,
} from "../hooks/useCooks";
import {
  draftKey,
  dropDraft,
  readDraft,
  saveDraft,
  type FormDraft,
  type Values,
} from "../formDraft";
import { localToday } from "../localDay";
import { methodSuggestions } from "../methods";
import { RatingInput } from "./RatingInput";
import styles from "./CookFormPage.module.css";

type Me = components["schemas"]["Me"];

const MEASURES = [
  ["cooking_temperature_c", "cooks.field.cookingTemperature"],
  ["core_temperature_c", "cooks.field.coreTemperature"],
  ["weight_kg", "cooks.field.weight"],
] as const satisfies readonly (readonly [MeasureField, string])[];

const STARTER = [
  "sousVide",
  "smoker",
  "oven",
  "barbecue",
  "kamado",
  "slowCooker",
] as const;

const MAX_TIME_MIN = 20160;

/** The fields a message can be shown under (the be's `loc` names). */
type ErrorField =
  | "cut_id"
  | "name"
  | "method"
  | MeasureField
  | "cooking_time_min"
  | "notes"
  | "rating"
  | "last_cooked";

type Errors = Partial<Record<ErrorField, string>>;

const ERROR_FIELDS: readonly string[] = [
  "cut_id",
  "name",
  "method",
  "cooking_temperature_c",
  "core_temperature_c",
  "weight_kg",
  "cooking_time_min",
  "notes",
  "rating",
  "last_cooked",
] satisfies ErrorField[];

/**
 * The inputs' starting strings. Measures keep the storage precision, not the
 * display one, so a prefilled value converts back to what is stored.
 */
function prefill(cook: Cook | undefined, units: Units, today: string): Values {
  const measure = (field: MeasureField) => {
    const stored = field === "weight_kg" ? null : (cook?.[field] ?? null);
    return stored === null ? "" : String(toInput(field, stored, units));
  };
  const time = cook?.cooking_time_min ?? null;
  const hours = time === null ? 0 : Math.floor(time / 60);
  const minutes = time === null ? 0 : time % 60;
  return {
    name: cook?.name ?? "",
    method: cook?.method ?? "",
    cooking_temperature_c: measure("cooking_temperature_c"),
    core_temperature_c: measure("core_temperature_c"),
    weight_kg: measure("weight_kg"),
    hours: hours === 0 ? "" : String(hours),
    minutes:
      time === null || (minutes === 0 && hours > 0) ? "" : String(minutes),
    notes: cook?.notes ?? "",
    last_cooked: today,
  };
}

/** An empty number input is `null` (it clears the value), never `0` or `NaN`. */
function numberOf(input: string): number | null {
  return input.trim() === "" ? null : Number(input);
}

function minutesOf(values: Values): number | null {
  const hours = numberOf(values.hours);
  const minutes = numberOf(values.minutes);
  if (hours === null && minutes === null) return null;
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function textOf(input: string): string | null {
  const text = input.trim();
  return text === "" ? null : text;
}

function storedOf(field: MeasureField, values: Values, units: Units) {
  const input = numberOf(values[field]);
  return input === null ? null : toStored(field, input, units);
}

/** The body fields every save may carry, read from the inputs. */
function fieldsOf(values: Values, rating: number | null, units: Units) {
  return {
    name: textOf(values.name),
    method: values.method.trim(),
    cooking_temperature_c: storedOf("cooking_temperature_c", values, units),
    core_temperature_c: storedOf("core_temperature_c", values, units),
    weight_kg: storedOf("weight_kg", values, units),
    cooking_time_min: minutesOf(values),
    notes: textOf(values.notes),
    rating,
  };
}

/** A create records one cooking; its parameters are required (see `validate`). */
function createBody(
  cut: CutDetail,
  values: Values,
  rating: number | null,
  units: Units,
): CookingCreate {
  const fields = fieldsOf(values, rating, units);
  const body: CookingCreate = {
    cut_id: cut.id,
    method: fields.method,
    cooking_temperature_c: fields.cooking_temperature_c!,
    core_temperature_c: fields.core_temperature_c!,
    cooking_time_min: fields.cooking_time_min!,
    day: values.last_cooked,
  };
  if (fields.weight_kg !== null) body.weight_kg = fields.weight_kg;
  if (fields.notes !== null) body.notes = fields.notes;
  if (rating !== null) body.rating = rating;
  return body;
}

/**
 * An edit sends only what the user changed: a measure shown in lb at two
 * decimals does not round-trip to kg at three (2.5 kg -> 5.51 lb -> 2.499 kg),
 * so an untouched input must not be sent back.
 */
function updateBody(
  cook: Cook,
  cut: CutDetail,
  initial: Values,
  values: Values,
  rating: number | null,
  units: Units,
): CookUpdate {
  const fields = fieldsOf(values, rating, units);
  const changed = (key: keyof Values) => values[key] !== initial[key];
  const body: CookUpdate = {};
  if (cut.id !== cook.cut.id) body.cut_id = cut.id;
  if (changed("name")) body.name = fields.name;
  if (changed("method")) body.method = fields.method;
  for (const field of [
    "cooking_temperature_c",
    "core_temperature_c",
  ] as const) {
    if (changed(field)) body[field] = fields[field] ?? undefined;
  }
  if (changed("hours") || changed("minutes")) {
    body.cooking_time_min = fields.cooking_time_min ?? undefined;
  }
  if (changed("notes")) body.notes = fields.notes;
  return body;
}

/** The be's `422` messages by field; anything else is a form-wide error. */
function serverErrors(error: unknown): Errors | null {
  if (!(error instanceof ApiError) || error.status !== 422) return null;
  const errors: Errors = {};
  for (const item of error.errors ?? []) {
    const [where, field] = item.loc;
    if (where === "body" && typeof field === "string") {
      if (ERROR_FIELDS.includes(field)) {
        errors[field as ErrorField] ??= item.msg;
      }
    }
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={styles.error}>
      {message}
    </p>
  );
}

interface FieldProps {
  inputId: string;
  errorId: string;
  message?: string;
  label: string;
  children: ReactNode;
}

/** A labelled input with its error message underneath. */
function Field({ inputId, errorId, message, label, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      {children}
      <FieldError id={errorId} message={message} />
    </div>
  );
}

interface CookFormProps {
  cook?: Cook;
  cut: CutDetail;
  /** What the user typed before "Change cut", in the user's current units. */
  draft: FormDraft | null;
}

/** The draft kept for this form, unless it is in other units than today's. */
function useDraft(cookId: string | undefined, units: Units): FormDraft | null {
  const [draft] = useState(() => readDraft(draftKey(cookId)));
  return draft?.units === units ? draft : null;
}

function CookForm({ cook, cut, draft }: CookFormProps) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const create = useRecordCooking();
  const update = useUpdateCook(cook?.id ?? "");
  const { data: facets } = useCookFacets();
  const id = useId();
  const language = i18n.language;
  const units = unitsOf(me);
  const [today] = useState(localToday);
  const [initial] = useState(() => prefill(cook, units, today));
  // An older draft may lack inputs: those start from their prefill.
  const [values, setValues] = useState<Values>(() => ({
    ...initial,
    ...draft?.values,
  }));
  const [rating, setRating] = useState(
    draft ? draft.rating : (cook?.rating ?? null),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const pending = create.isPending || update.isPending;

  const suggestions = methodSuggestions(
    facets?.methods ?? [],
    STARTER.map((key) => t(`cooks.methods.starter.${key}`)),
  );
  const number = new Intl.NumberFormat(language);

  function set(key: keyof Values) {
    return (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));
  }

  function validate(): Errors {
    const found: Errors = {};
    if (values.method.trim() === "") {
      found.method = t("cooks.form.methodRequired");
    }
    for (const [field] of MEASURES) {
      const input = numberOf(values[field]);
      const [min, max] = rangeIn(field, units);
      // A new cooking needs both temperatures; the weight stays optional.
      const missing = !cook && input === null && field !== "weight_kg";
      if (missing || (input !== null && !(input >= min && input <= max))) {
        found[field] = t("cooks.form.range", {
          min: number.format(min),
          max: number.format(max),
          unit: unitSymbol(field, units),
        });
      }
    }
    const time = minutesOf(values);
    if (
      (!cook && time === null) ||
      (time !== null &&
        !(Number.isInteger(time) && time >= 1 && time <= MAX_TIME_MIN))
    ) {
      found.cooking_time_min = t("cooks.form.timeRange");
    }
    if (!cook && !(values.last_cooked !== "" && values.last_cooked <= today)) {
      found.last_cooked = t("cooks.form.dayInvalid");
    }
    return found;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length > 0) return;
    try {
      let saved: { id: string } | undefined = cook;
      if (!cook) {
        const recorded = await create.mutateAsync(
          createBody(cut, values, rating, units),
        );
        saved = recorded.cook;
      } else {
        const body = updateBody(cook, cut, initial, values, rating, units);
        if (Object.keys(body).length > 0) {
          saved = await update.mutateAsync(body);
        }
      }
      dropDraft(draftKey(cook?.id));
      void navigate(`/cooks/${saved!.id}`, { replace: true });
    } catch (error) {
      const fromServer = serverErrors(error);
      if (fromServer) setErrors(fromServer);
      else setFailed(true);
    }
  }

  const errorId = (field: ErrorField) => `${id}-${field}-error`;
  const described = (field: ErrorField) =>
    errors[field]
      ? { "aria-invalid": true, "aria-describedby": errorId(field) }
      : {};

  const field = (name: ErrorField) => ({
    inputId: `${id}-${name}`,
    errorId: errorId(name),
    message: errors[name],
  });

  return (
    <section>
      <h2>{t(cook ? "cooks.form.titleEdit" : "cooks.form.titleNew")}</h2>
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <div className={styles.field}>
          <span className={styles.label}>{t("cooks.field.cut")}</span>
          <div className={styles.cut}>
            <span>
              <span>{localName(cut.names, language)}</span>
              {" · "}
              <span>{localName(cut.chart.animal.names, language)}</span>
            </span>
            <Link
              className={styles.link}
              to={pickCutHref(cook?.id)}
              onClick={() =>
                saveDraft(draftKey(cook?.id), {
                  values,
                  rating,
                  cutId: cut.id,
                  units,
                })
              }
            >
              {t("cooks.form.changeCut")}
            </Link>
          </div>
          <FieldError id={errorId("cut_id")} message={errors.cut_id} />
        </div>
        {cook && (
          <Field {...field("name")} label={t("cooks.form.name")}>
            <input
              id={`${id}-name`}
              className={styles.input}
              type="text"
              maxLength={60}
              value={values.name}
              onChange={set("name")}
              {...described("name")}
            />
          </Field>
        )}
        <Field {...field("method")} label={t("cooks.field.method")}>
          <input
            id={`${id}-method`}
            className={styles.input}
            type="text"
            list={`${id}-methods`}
            maxLength={40}
            required
            value={values.method}
            onChange={set("method")}
            {...described("method")}
          />
          <datalist id={`${id}-methods`}>
            {suggestions.map((method) => (
              <option key={method} value={method} />
            ))}
          </datalist>
        </Field>
        {/* A cook has no weight and no rating: they belong to its sessions. */}
        {MEASURES.filter(([name]) => !cook || name !== "weight_kg").map(
          ([name, label]) => {
            const [min, max] = rangeIn(name, units);
            return (
              <Field
                key={name}
                {...field(name)}
                label={t("cooks.form.withUnit", {
                  label: t(label),
                  unit: unitSymbol(name, units),
                })}
              >
                <input
                  id={`${id}-${name}`}
                  className={styles.input}
                  type="number"
                  inputMode="decimal"
                  min={min}
                  max={max}
                  step={inputStep(name, units)}
                  value={values[name]}
                  onChange={set(name)}
                  {...described(name)}
                />
              </Field>
            );
          },
        )}
        <fieldset className={styles.time} {...described("cooking_time_min")}>
          <legend className={styles.label}>{t("cooks.field.time")}</legend>
          <div className={styles.timeInputs}>
            <label className={styles.timePart}>
              <span>{t("cooks.form.hours")}</span>
              <input
                className={styles.input}
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX_TIME_MIN / 60}
                step={1}
                value={values.hours}
                onChange={set("hours")}
              />
            </label>
            <label className={styles.timePart}>
              <span>{t("cooks.form.minutes")}</span>
              <input
                className={styles.input}
                type="number"
                inputMode="numeric"
                min={0}
                max={59}
                step={1}
                value={values.minutes}
                onChange={set("minutes")}
              />
            </label>
          </div>
          <FieldError
            id={errorId("cooking_time_min")}
            message={errors.cooking_time_min}
          />
        </fieldset>
        <Field {...field("notes")} label={t("cooks.field.notes")}>
          <textarea
            id={`${id}-notes`}
            className={styles.notes}
            maxLength={10000}
            rows={4}
            value={values.notes}
            onChange={set("notes")}
            {...described("notes")}
          />
        </Field>
        {!cook && (
          <>
            <RatingInput value={rating} onChange={setRating} />
            <FieldError id={errorId("rating")} message={errors.rating} />
          </>
        )}
        {!cook && (
          <Field {...field("last_cooked")} label={t("cooks.field.lastCooked")}>
            <input
              id={`${id}-last_cooked`}
              className={styles.input}
              type="date"
              max={today}
              required
              value={values.last_cooked}
              onChange={set("last_cooked")}
              {...described("last_cooked")}
            />
          </Field>
        )}
        {failed && <p role="alert">{t("cooks.form.error")}</p>}
        <div>
          <button type="submit" className={styles.button} disabled={pending}>
            {t("cooks.form.save")}
          </button>
        </div>
      </form>
    </section>
  );
}

/** `/cooks/new?cut=<id>`: a new cook of the chosen cut. */
function NewCook() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const units = unitsOf(useOutletContext<Me>());
  const draft = useDraft(undefined, units);
  const cutId = params.get("cut") ?? draft?.cutId ?? null;
  const { data: cut } = useCutForCook(cutId);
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
  if (!cut) return null;
  // The inputs hold values in the user's units: a units switch starts over.
  return <CookForm key={units} cut={cut} draft={draft} />;
}

/** `/cooks/:cookId/edit[?cut=<id>]`: `?cut=` replaces the cook's cut. */
function EditCook({ cookId }: { cookId: string }) {
  const [params] = useSearchParams();
  const { data: cook } = useCook(cookId);
  const units = unitsOf(useOutletContext<Me>());
  const draft = useDraft(cookId, units);
  const cutId = params.get("cut") ?? draft?.cutId ?? null;
  const { data: picked } = useCutForCook(cutId);
  if (!cook || (cutId !== null && !picked)) return null;
  // The inputs hold values in the user's units: a units switch starts over.
  return (
    <CookForm
      key={`${cook.id}-${units}`}
      cook={cook}
      cut={picked ?? cook.cut}
      draft={draft}
    />
  );
}

/** The cook form, for a new cook or an existing one. */
export function CookFormPage() {
  const { cookId } = useParams();
  // Keyed by the cook: another cook's edit form starts from its own draft.
  return cookId ? <EditCook key={cookId} cookId={cookId} /> : <NewCook />;
}
