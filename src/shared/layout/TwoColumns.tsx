import type { ReactNode } from "react";
import styles from "./TwoColumns.module.css";

export function TwoColumns({
  layout,
  start,
  end,
}: {
  layout: "sidebar" | "media";
  start: ReactNode;
  end: ReactNode;
}) {
  return (
    <div
      data-layout="two-columns"
      className={`${styles.root} ${styles[layout]}`}
    >
      <div className={styles.start}>{start}</div>
      <div className={styles.end}>{end}</div>
    </div>
  );
}
