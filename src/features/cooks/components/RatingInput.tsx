import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Flame } from "./Flames";
import flames from "./Flames.module.css";
import styles from "./RatingInput.module.css";

const FLAMES = [1, 2, 3, 4, 5];

interface RatingInputProps {
  value: number | null;
  onChange: (rating: number | null) => void;
}

/** Five radio buttons drawn as flames, plus "No rating". */
export function RatingInput({ value, onChange }: RatingInputProps) {
  const { t } = useTranslation();
  const name = useId();
  return (
    <fieldset className={styles.rating}>
      <legend>{t("cooks.field.rating")}</legend>
      <div className={styles.choices}>
        {FLAMES.map((n) => (
          <label key={n} className={styles.flame}>
            <input
              type="radio"
              name={name}
              className={styles.radio}
              checked={value === n}
              aria-label={t("cooks.rating.value", { rating: n })}
              onChange={() => onChange(n)}
            />
            <Flame
              className={value !== null && n <= value ? flames.on : flames.off}
            />
          </label>
        ))}
        <label className={styles.none}>
          <input
            type="radio"
            name={name}
            checked={value === null}
            onChange={() => onChange(null)}
          />
          {t("cooks.form.noRating")}
        </label>
      </div>
    </fieldset>
  );
}
