import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  inputStep,
  rangeIn,
  unitSymbol,
  type Units,
} from "../../../shared/units/units";
import type { Values } from "../formDraft";
import { MAX_TIME_MIN } from "../formValues";
import { useCookFacets } from "../hooks/useCooks";
import { methodSuggestions, STARTER_METHODS } from "../methods";
import type { ParamKey } from "../outcome";
import styles from "./ParamsFields.module.css";

/** The inputs that make a cook's identity: method, temperatures and time. */
export type ParamValues = Pick<
  Values,
  | "method"
  | "cooking_temperature_c"
  | "core_temperature_c"
  | "hours"
  | "minutes"
>;
export type ParamField = keyof ParamValues;
export type ParamErrors = Partial<
  Record<
    | "method"
    | "cooking_temperature_c"
    | "core_temperature_c"
    | "cooking_time_min",
    string
  >
>;

interface ParamsFieldsProps {
  values: ParamValues;
  onChange: (field: ParamField, value: string) => void;
  /** The parameters that differ from the cook the form started from. */
  changed: ParamKey[];
  units: Units;
  errors: ParamErrors;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className={styles.error}>
      {message}
    </p>
  );
}

/**
 * The method and the compact row of cooking temperature, core temperature and
 * cooking time. A parameter that differs from the starting cook is outlined
 * and carries `data-changed`.
 */
export function ParamsFields({
  values,
  onChange,
  changed,
  units,
  errors,
}: ParamsFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: facets } = useCookFacets();
  const suggestions = methodSuggestions(
    facets?.methods ?? [],
    STARTER_METHODS.map((key) => t(`cooks.methods.starter.${key}`)),
  );
  const mark = (key: ParamKey) =>
    changed.includes(key) ? { "data-changed": true } : {};
  const invalid = (field: keyof ParamErrors) =>
    errors[field]
      ? { "aria-invalid": true, "aria-describedby": `${id}-${field}-error` }
      : {};

  function temperature(
    field: "cooking_temperature_c" | "core_temperature_c",
    key: ParamKey,
    short: string,
    label: string,
  ) {
    const [min, max] = rangeIn(field, units);
    const unit = unitSymbol(field, units);
    return (
      <label className={styles.cell} {...mark(key)}>
        <span className={styles.caption}>{short}</span>
        <span className={styles.box}>
          <input
            type="number"
            inputMode="decimal"
            aria-label={t("cooks.form.withUnit", { label, unit })}
            min={min}
            max={max}
            step={inputStep(field, units)}
            value={values[field]}
            onChange={(event) => onChange(field, event.target.value)}
            {...mark(key)}
            {...invalid(field)}
          />
          <span aria-hidden>{unit}</span>
        </span>
      </label>
    );
  }

  return (
    <div className={styles.params}>
      <div className={styles.method}>
        <label htmlFor={`${id}-method`} className={styles.label}>
          {t("cooks.field.method")}
        </label>
        <input
          id={`${id}-method`}
          className={styles.text}
          type="text"
          list={`${id}-methods`}
          maxLength={40}
          required
          value={values.method}
          onChange={(event) => onChange("method", event.target.value)}
          {...mark("method")}
          {...invalid("method")}
        />
        <datalist id={`${id}-methods`}>
          {suggestions.map((method) => (
            <option key={method} value={method} />
          ))}
        </datalist>
        <FieldError id={`${id}-method-error`} message={errors.method} />
      </div>
      <div className={styles.row} data-params-row>
        {temperature(
          "cooking_temperature_c",
          "cookingC",
          t("cooks.form.cookingShort"),
          t("cooks.field.cookingTemperature"),
        )}
        {temperature(
          "core_temperature_c",
          "coreC",
          t("cooks.form.coreShort"),
          t("cooks.field.coreTemperature"),
        )}
        <div
          className={styles.cell}
          role="group"
          aria-label={t("cooks.field.time")}
          {...mark("minutes")}
        >
          <span className={styles.caption}>{t("cooks.form.timeShort")}</span>
          <span className={styles.box}>
            <input
              type="number"
              inputMode="numeric"
              aria-label={t("cooks.form.hours")}
              min={0}
              max={MAX_TIME_MIN / 60}
              step={1}
              value={values.hours}
              onChange={(event) => onChange("hours", event.target.value)}
              {...mark("minutes")}
              {...invalid("cooking_time_min")}
            />
            <span aria-hidden>{t("cooks.form.hoursUnit")}</span>
            <input
              type="number"
              inputMode="numeric"
              className={styles.minutes}
              aria-label={t("cooks.form.minutes")}
              min={0}
              max={59}
              step={1}
              value={values.minutes}
              onChange={(event) => onChange("minutes", event.target.value)}
              {...mark("minutes")}
              {...invalid("cooking_time_min")}
            />
            <span aria-hidden>{t("cooks.form.minutesUnit")}</span>
          </span>
        </div>
      </div>
      <FieldError
        id={`${id}-cooking_temperature_c-error`}
        message={errors.cooking_temperature_c}
      />
      <FieldError
        id={`${id}-core_temperature_c-error`}
        message={errors.core_temperature_c}
      />
      <FieldError
        id={`${id}-cooking_time_min-error`}
        message={errors.cooking_time_min}
      />
    </div>
  );
}
