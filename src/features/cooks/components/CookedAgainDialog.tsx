import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Cook } from "../api";
import { useRecordCooking } from "../hooks/useCooks";
import { localToday } from "../localDay";
import { RatingInput } from "./RatingInput";
import styles from "./CookedAgainDialog.module.css";

interface CookedAgainDialogProps {
  cook: Cook;
  open: boolean;
  onClose: () => void;
}

/** The form; mounted only while the dialog is open, so it starts fresh each time. */
function AgainForm({
  cook,
  onClose,
}: Pick<CookedAgainDialogProps, "cook" | "onClose">) {
  const { t } = useTranslation();
  const id = useId();
  const again = useRecordCooking();
  const [today] = useState(localToday);
  const [day, setDay] = useState(today);
  const [rating, setRating] = useState<number | null>(
    cook.rating === null ? null : Math.round(cook.rating),
  );
  const [notes, setNotes] = useState(cook.notes ?? "");

  function confirm(event: FormEvent) {
    event.preventDefault();
    again.mutate(
      {
        cut_id: cook.cut.id,
        method: cook.method,
        // A cook's parameters are all set once it has a session.
        cooking_temperature_c: cook.cooking_temperature_c!,
        core_temperature_c: cook.core_temperature_c!,
        cooking_time_min: cook.cooking_time_min!,
        day,
        rating,
        notes: notes.trim() === "" ? null : notes,
      },
      { onSuccess: onClose },
    );
  }

  return (
    <form onSubmit={confirm}>
      <h3>{t("cooks.again.title")}</h3>
      <label htmlFor={`${id}-day`}>{t("cooks.again.day")}</label>
      <input
        id={`${id}-day`}
        className={styles.input}
        type="date"
        max={today}
        required
        value={day}
        onChange={(e) => setDay(e.target.value)}
      />
      <RatingInput value={rating} onChange={setRating} />
      <label htmlFor={`${id}-notes`}>{t("cooks.field.notes")}</label>
      <textarea
        id={`${id}-notes`}
        className={styles.input}
        maxLength={10000}
        rows={4}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {again.isError && <p role="alert">{t("cooks.page.error")}</p>}
      <div className={styles.buttons}>
        <button
          type="submit"
          className={styles.button}
          disabled={again.isPending}
        >
          {t("cooks.again.confirm")}
        </button>
        <button type="button" className={styles.button} onClick={onClose}>
          {t("cooks.again.cancel")}
        </button>
      </div>
    </form>
  );
}

/** Modal asking the day (default today), rating and notes of cooking a cook again. */
export function CookedAgainDialog({
  cook,
  open,
  onClose,
}: CookedAgainDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose}>
      {open && <AgainForm cook={cook} onClose={onClose} />}
    </dialog>
  );
}
