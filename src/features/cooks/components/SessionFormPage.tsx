import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useOutletContext, useParams } from "react-router";
import { ApiError } from "../../../shared/api/errors";
import type { components } from "../../../shared/api/schema";
import {
  rangeIn,
  toInput,
  unitSymbol,
  unitsOf,
} from "../../../shared/units/units";
import type { CookingSession, SessionUpdate } from "../api";
import { inRange } from "../paramsForm";
import { numberOf, serverErrors } from "../formValues";
import { useCook, useUpdateSession } from "../hooks/useCooks";
import { localToday } from "../localDay";
import { valueToSend, type Started } from "../storedValue";
import { FieldError } from "./ParamsFields";
import { RatingInput } from "./RatingInput";
import styles from "./SessionFormPage.module.css";

type Me = components["schemas"]["Me"];

type ErrorField = "day" | "weight_kg" | "rating" | "notes";
type Errors = Partial<Record<ErrorField, string>>;

const ERROR_FIELDS: readonly ErrorField[] = [
  "day",
  "weight_kg",
  "rating",
  "notes",
];

function SessionForm({
  cookId,
  session,
}: {
  cookId: string;
  session: CookingSession;
}) {
  const { t, i18n } = useTranslation();
  const me = useOutletContext<Me>();
  const navigate = useNavigate();
  const update = useUpdateSession(cookId, session.id);
  const id = useId();
  const units = unitsOf(me);
  const language = i18n.language;
  const [today] = useState(localToday);
  // The weight is shown in the user's units; an untouched text sends nothing.
  const [started] = useState<Started | undefined>(() =>
    session.weight_kg === null
      ? undefined
      : {
          text: String(toInput("weight_kg", session.weight_kg, units)),
          stored: session.weight_kg,
        },
  );
  const [day, setDay] = useState(session.day);
  const [weight, setWeight] = useState(started?.text ?? "");
  const [rating, setRating] = useState(session.rating);
  const [notes, setNotes] = useState(session.notes ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);

  function validate(): Errors {
    const found: Errors = {};
    if (day === "" || day > today) found.day = t("cooks.form.dayInvalid");
    if (numberOf(weight) !== null && !inRange("weight_kg", weight, units)) {
      const [min, max] = rangeIn("weight_kg", units);
      const number = new Intl.NumberFormat(language);
      found.weight_kg = t("cooks.form.range", {
        min: number.format(min),
        max: number.format(max),
        unit: unitSymbol("weight_kg", units),
      });
    }
    return found;
  }

  /** Only what the user changed: a weight shown in lb does not round-trip. */
  function body(): SessionUpdate {
    const sent: SessionUpdate = {};
    if (day !== session.day) sent.day = day;
    if (weight !== (started?.text ?? "")) {
      sent.weight_kg = valueToSend("weight_kg", weight, started, units);
    }
    if (rating !== session.rating) sent.rating = rating;
    if (notes !== (session.notes ?? "")) {
      sent.notes = notes.trim() === "" ? null : notes.trim();
    }
    return sent;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFailed(false);
    if (Object.keys(found).length > 0) return;
    try {
      const sent = body();
      if (Object.keys(sent).length > 0) await update.mutateAsync(sent);
      void navigate(`/cooks/${cookId}/sessions/${session.id}`, {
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
  const [minWeight, maxWeight] = rangeIn("weight_kg", units);

  return (
    <section className={styles.page}>
      <h2>{t("cooks.session.titleEdit")}</h2>
      <form className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={`${id}-day`}>{t("cooks.form.day")}</label>
            <input
              id={`${id}-day`}
              className={styles.input}
              type="date"
              max={today}
              required
              value={day}
              onChange={(e) => setDay(e.target.value)}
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
              min={minWeight}
              max={maxWeight}
              step="any"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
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
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            {...described("notes")}
          />
          <FieldError id={errorId("notes")} message={errors.notes} />
        </div>
        {failed && <p role="alert">{t("cooks.session.error")}</p>}
        <div>
          <button
            type="submit"
            className={styles.button}
            disabled={update.isPending}
          >
            {t("cooks.form.save")}
          </button>
        </div>
      </form>
    </section>
  );
}

/** `/cooks/:cookId/sessions/:sessionId/edit`: day, weight, rating and notes. */
export function SessionFormPage() {
  const { cookId = "", sessionId = "" } = useParams();
  const { data: cook } = useCook(cookId);
  const units = unitsOf(useOutletContext<Me>());
  if (!cook) return null;
  const session = cook.sessions.find((s) => s.id === sessionId);
  if (!session) throw new ApiError(404, { title: "Not Found" });
  // The weight starts in the user's units: a units switch starts over.
  return (
    <SessionForm
      key={`${session.id}-${units}`}
      cookId={cook.id}
      session={session}
    />
  );
}
