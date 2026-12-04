import { useTranslation } from "react-i18next";
import styles from "./Flames.module.css";

const FLAMES = [1, 2, 3, 4, 5];

/** One flame icon; `className` lights it or not. */
export function Flame({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-7 1 1 1 2 2 3 1-2 1-5 1-8z" />
    </svg>
  );
}

/** A read-only rating of 1 to 5 flames; a cook's average rating is rounded. */
export function Flames({ rating: average }: { rating: number }) {
  const { t } = useTranslation();
  const rating = Math.round(average);
  return (
    <span
      role="img"
      className={styles.flames}
      aria-label={t("cooks.rating.value", { rating })}
    >
      {FLAMES.map((n) => (
        <Flame key={n} className={n <= rating ? styles.on : styles.off} />
      ))}
    </span>
  );
}
