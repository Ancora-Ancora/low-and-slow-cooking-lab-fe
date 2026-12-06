import { useId, useState, type FormEvent } from "react";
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
import { unitsOf, type Units } from "../../../shared/units/units";
import type { Cook, CookUpdate, CutDetail } from "../api";
import {
  draftKey,
  dropDraft,
  saveDraft,
  useDraft,
  type FormDraft,
  type Values,
} from "../formDraft";
import { minutesOf, serverErrors, timeTexts } from "../formValues";
import {
  useCook,
  useCooks,
  useCutForCook,
  useUpdateCook,
} from "../hooks/useCooks";
import { cookingOutcome, type Outcome } from "../outcome";
import {
  changedFrom,
  readParams,
  startedOf,
  validateParams,
  TEMPERATURES,
  type StartedTemperatures,
} from "../paramsForm";
import { valueToSend } from "../storedValue";
import { JoinBox, OutcomeBox } from "./OutcomeBox";
import {
  FieldError,
  ParamsFields,
  type ParamErrors,
  type ParamField,
} from "./ParamsFields";
import styles from "./CookFormPage.module.css";

type Me = components["schemas"]["Me"];

/** The fields a message can be shown under (the be's `loc` names). */
type ErrorField =
  | "cut_id"
  | "name"
  | "method"
  | "cooking_temperature_c"
  | "core_temperature_c"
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
];

/** The inputs' starting strings: the cook's own values, in the user's units. */
function prefill(cook: Cook, started: StartedTemperatures): Values {
  return {
    name: cook.name ?? "",
    method: cook.method,
    cooking_temperature_c: started.cooking_temperature_c?.text ?? "",
    core_temperature_c: started.core_temperature_c?.text ?? "",
    weight_kg: "",
    ...timeTexts(cook.cooking_time_min ?? null),
    notes: cook.notes ?? "",
    last_cooked: "",
  };
}

function textOf(input: string): string | null {
  const text = input.trim();
  return text === "" ? null : text;
}

/**
 * An edit sends only what the user changed. A value shown in °F or lb does not
 * round-trip to what is stored (68 °C shows as 154 °F, which is 67.78 °C), so
 * an untouched input must not be sent back.
 */
function updateBody(
  cook: Cook,
  cut: CutDetail,
  initial: Values,
  values: Values,
  started: StartedTemperatures,
  units: Units,
): CookUpdate {
  const changed = (key: keyof Values) => values[key] !== initial[key];
  const body: CookUpdate = {};
  if (cut.id !== cook.cut.id) body.cut_id = cut.id;
  if (changed("name")) body.name = textOf(values.name);
  if (changed("method")) body.method = values.method.trim();
  for (const field of TEMPERATURES) {
    if (changed(field)) {
      const sent = valueToSend(field, values[field], started[field], units);
      if (sent !== null) body[field] = sent;
    }
  }
  if (changed("hours") || changed("minutes")) {
    const minutes = minutesOf(values);
    if (minutes !== null) body.cooking_time_min = minutes;
  }
  if (changed("notes")) body.notes = textOf(values.notes);
  return body;
}

interface CookFormProps {
  cook: Cook;
  cut: CutDetail;
  /** The cooks of `cut`, to tell when the edit gives the cook another one's identity. */
  cooks: Cook[];
  /** What the user typed before "Change cut", in the user's current units. */
  draft: FormDraft | null;
}

function CookForm({ cook, cut, cooks, draft }: CookFormProps) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const update = useUpdateCook(cook.id);
  const id = useId();
  const language = i18n.language;
  const units = unitsOf(me);
  const [started] = useState(() => startedOf(cook, units));
  const [initial] = useState(() => prefill(cook, started));
  // An older draft may lack inputs: those start from their prefill.
  const [values, setValues] = useState<Values>(() => ({
    ...initial,
    ...draft?.values,
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  // The cook the be named when it refused the edit because it would duplicate it.
  const [race, setRace] = useState<{ id: string; number: number } | null>(null);
  const cutName = localName(cut.names, language);

  const params = readParams(values, started, units);
  const outcome: Outcome | null =
    params && cookingOutcome(cooks, params, cook.id);
  const changed = changedFrom(cook, values, started, units);
  let joins: number | null = race?.number ?? null;
  if (outcome?.kind === "session") joins = outcome.cook.number;

  function set(key: keyof Values) {
    return (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value }));
  }

  function validate(): Errors {
    return validateParams(values, units, t, language);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length > 0) return;
    try {
      const body = updateBody(cook, cut, initial, values, started, units);
      let saved = cook;
      if (Object.keys(body).length > 0) {
        saved = await update.mutateAsync({ ...body, merge: joins !== null });
      }
      dropDraft(draftKey(cook.id));
      // After a join the answer is the other cook, with its own number.
      void navigate(`/cuts/${saved.cut.id}?cook=${saved.number}`, {
        replace: true,
      });
    } catch (error) {
      if (error instanceof ApiError && error.sameCook) {
        setRace(error.sameCook);
        return;
      }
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
    <section>
      <h2>{t("cooks.form.titleEdit")}</h2>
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
        <div className={styles.field}>
          <label htmlFor={`${id}-name`} className={styles.label}>
            {t("cooks.form.name")}
          </label>
          <input
            id={`${id}-name`}
            className={styles.input}
            type="text"
            maxLength={60}
            value={values.name}
            onChange={set("name")}
            {...described("name")}
          />
          <FieldError id={errorId("name")} message={errors.name} />
        </div>
        <ParamsFields
          values={values}
          onChange={(field: ParamField, value) => {
            setRace(null);
            setValues((current) => ({ ...current, [field]: value }));
          }}
          changed={changed}
          units={units}
          errors={paramErrors}
        />
        <div className={styles.field}>
          <label htmlFor={`${id}-notes`} className={styles.label}>
            {t("cooks.field.notes")}
          </label>
          <textarea
            id={`${id}-notes`}
            className={styles.notes}
            maxLength={10000}
            rows={4}
            value={values.notes}
            onChange={set("notes")}
            {...described("notes")}
          />
          <FieldError id={errorId("notes")} message={errors.notes} />
        </div>
        {outcome?.kind === "session" ? (
          <OutcomeBox
            edit
            outcome={outcome}
            params={params}
            cutName={cutName}
            units={units}
          />
        ) : (
          race && <JoinBox number={race.number} />
        )}
        {failed && <p role="alert">{t("cooks.form.error")}</p>}
        <div className={styles.actions}>
          <button
            type="submit"
            className={styles.button}
            disabled={update.isPending}
          >
            {joins === null
              ? t("cooks.form.save")
              : t("cooks.form.join", { number: joins })}
          </button>
          <Link
            to={`/cuts/${cook.cut.id}?cook=${cook.number}`}
            className={styles.cancel}
            onClick={() => dropDraft(draftKey(cook.id))}
          >
            {t("cooks.form.cancel")}
          </Link>
        </div>
      </form>
    </section>
  );
}

/** Loads the cut's cooks, then shows the form that compares with them. */
function CookFormLoader({
  cook,
  cut,
  draft,
}: {
  cook: Cook;
  cut: CutDetail;
  draft: FormDraft | null;
}) {
  const cooks = useCooks({ cut: cut.id, order: "last_cooked" });
  // A failed list only loses the preview: the be still refuses a duplicate.
  if (!cooks.isError && (!cooks.data || cooks.isPlaceholderData)) return null;
  return (
    <CookForm cook={cook} cut={cut} cooks={cooks.data ?? []} draft={draft} />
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
    <CookFormLoader
      key={`${cook.id}-${units}`}
      cook={cook}
      cut={picked ?? cook.cut}
      draft={draft}
    />
  );
}
