import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router";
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
import type { Cook, CookUpdate, CutDetail } from "../api";
import {
  useCook,
  useCookFacets,
  useCutForCook,
  useUpdateCook,
} from "../hooks/useCooks";
import {
  draftKey,
  dropDraft,
  saveDraft,
  useDraft,
  type FormDraft,
  type Values,
} from "../formDraft";
import {
  MAX_TIME_MIN,
  minutesOf,
  numberOf,
  serverErrors,
  timeTexts,
  validMinutes,
} from "../formValues";
import { methodSuggestions, STARTER_METHODS } from "../methods";
import styles from "./CookFormPage.module.css";

type Me = components["schemas"]["Me"];

const MEASURES = [
  ["cooking_temperature_c", "cooks.field.cookingTemperature"],
  ["core_temperature_c", "cooks.field.coreTemperature"],
] as const satisfies readonly (readonly [MeasureField, string])[];

/** The fields a message can be shown under (the be's `loc` names). */
type ErrorField =
  | "cut_id"
  | "name"
  | "method"
  | (typeof MEASURES)[number][0]
  | "cooking_time_min"
  | "notes";

type Errors = Partial<Record<ErrorField, string>>;

const ERROR_FIELDS: readonly ErrorField[] = [
  "cut_id",
  "name",
  "method",
  "cooking_temperature_c",
  "core_temperature_c",
  "cooking_time_min",
  "notes",
] satisfies ErrorField[];

/**
 * The inputs' starting strings. Measures keep the storage precision, not the
 * display one, so a prefilled value converts back to what is stored.
 */
function prefill(cook: Cook, units: Units): Values {
  const measure = (field: MeasureField) => {
    const stored = field === "weight_kg" ? null : (cook[field] ?? null);
    return stored === null ? "" : String(toInput(field, stored, units));
  };
  return {
    name: cook.name ?? "",
    method: cook.method,
    cooking_temperature_c: measure("cooking_temperature_c"),
    core_temperature_c: measure("core_temperature_c"),
    weight_kg: "",
    ...timeTexts(cook.cooking_time_min),
    notes: cook.notes ?? "",
    last_cooked: "",
  };
}

function textOf(input: string): string | null {
  const text = input.trim();
  return text === "" ? null : text;
}

function storedOf(field: MeasureField, values: Values, units: Units) {
  const input = numberOf(values[field]);
  return input === null ? null : toStored(field, input, units);
}

/** The body fields an edit may carry, read from the inputs. */
function fieldsOf(values: Values, units: Units) {
  return {
    name: textOf(values.name),
    method: values.method.trim(),
    cooking_temperature_c: storedOf("cooking_temperature_c", values, units),
    core_temperature_c: storedOf("core_temperature_c", values, units),
    cooking_time_min: minutesOf(values),
    notes: textOf(values.notes),
  };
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
  units: Units,
): CookUpdate {
  const fields = fieldsOf(values, units);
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
  cook: Cook;
  cut: CutDetail;
  /** What the user typed before "Change cut", in the user's current units. */
  draft: FormDraft | null;
}

function CookForm({ cook, cut, draft }: CookFormProps) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const update = useUpdateCook(cook.id);
  const { data: facets } = useCookFacets();
  const id = useId();
  const language = i18n.language;
  const units = unitsOf(me);
  const [initial] = useState(() => prefill(cook, units));
  // An older draft may lack inputs: those start from their prefill.
  const [values, setValues] = useState<Values>(() => ({
    ...initial,
    ...draft?.values,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const pending = update.isPending;

  const suggestions = methodSuggestions(
    facets?.methods ?? [],
    STARTER_METHODS.map((key) => t(`cooks.methods.starter.${key}`)),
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
      if (input !== null && !(input >= min && input <= max)) {
        found[field] = t("cooks.form.range", {
          min: number.format(min),
          max: number.format(max),
          unit: unitSymbol(field, units),
        });
      }
    }
    const time = minutesOf(values);
    if (time !== null && !validMinutes(time)) {
      found.cooking_time_min = t("cooks.form.timeRange");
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
      const body = updateBody(cook, cut, initial, values, units);
      if (Object.keys(body).length > 0) {
        await update.mutateAsync(body);
      }
      dropDraft(draftKey(cook.id));
      void navigate(`/cooks/${cook.id}`, { replace: true });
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

  const field = (name: ErrorField) => ({
    inputId: `${id}-${name}`,
    errorId: errorId(name),
    message: errors[name],
  });

  return (
    <section>
      <h2>{t("cooks.form.titleEdit")}</h2>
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
              to={pickCutHref(cook.id)}
              onClick={() =>
                saveDraft(draftKey(cook.id), {
                  values,
                  rating: null,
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
        {MEASURES.map(([name, label]) => {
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
        })}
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

/** `/cooks/:cookId/edit[?cut=<id>]`: `?cut=` replaces the cook's cut. */
export function CookFormPage() {
  const { cookId } = useParams();
  // Keyed by the cook: another cook's edit form starts from its own draft.
  return <EditCook key={cookId} cookId={cookId!} />;
}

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
