import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ApiError } from "../../../shared/api/errors";
import styles from "./NameForm.module.css";

type Failure =
  | { kind: "exists"; to: string | null }
  | { kind: "invalid" }
  | { kind: "error" };

function failureOf(error: unknown): Failure {
  if (error instanceof ApiError && error.status === 409) {
    const existing = error.existing;
    const to = existing
      ? `/${existing.kind === "animal" ? "animals" : "cuts"}/${existing.id}`
      : null;
    return { kind: "exists", to };
  }
  if (error instanceof ApiError && error.status === 422) {
    return { kind: "invalid" };
  }
  return { kind: "error" };
}

interface NameFormProps<T> {
  label: string;
  initial?: string;
  onSubmit: (name: string) => Promise<T>;
  onDone: (result: T) => void;
  onCancel: () => void;
}

/** One labelled name field with save and cancel, shown inline. */
export function NameForm<T>({
  label,
  initial = "",
  onSubmit,
  onDone,
  onCancel,
}: NameFormProps<T>) {
  const { t } = useTranslation();
  const inputId = useId();
  const [value, setValue] = useState(initial);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const name = value.trim();
    if (name === "") return;
    setPending(true);
    setFailure(null);
    try {
      onDone(await onSubmit(name));
    } catch (error) {
      setFailure(failureOf(error));
      setPending(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className={styles.form}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <input
        id={inputId}
        type="text"
        className={styles.input}
        value={value}
        maxLength={60}
        required
        onChange={(e) => setValue(e.target.value)}
      />
      {failure && (
        <p role="alert" className={styles.error}>
          {t(`catalog.edit.${failure.kind}`)}{" "}
          {failure.kind === "exists" && failure.to && (
            <Link to={failure.to}>{t("catalog.edit.open")}</Link>
          )}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" disabled={pending} className={styles.button}>
          {t("catalog.edit.save")}
        </button>
        <button type="button" onClick={onCancel} className={styles.button}>
          {t("catalog.edit.cancel")}
        </button>
      </div>
    </form>
  );
}

interface NameActionProps<T> {
  /** Text of the button that opens the form, also the field label. */
  button: string;
  initial?: string;
  onSubmit: (name: string) => Promise<T>;
  onDone: (result: T) => void;
}

/** A button that opens a `NameForm` in its place; it closes on done or cancel. */
export function NameAction<T>({
  button,
  initial,
  onSubmit,
  onDone,
}: NameActionProps<T>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        className={styles.button}
        onClick={() => setOpen(true)}
      >
        {button}
      </button>
    );
  }
  return (
    <NameForm
      label={t("catalog.edit.name")}
      initial={initial}
      onSubmit={onSubmit}
      onDone={(result) => {
        setOpen(false);
        onDone(result);
      }}
      onCancel={() => setOpen(false)}
    />
  );
}
