import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { draftKey, dropDraft } from "../formDraft";
import { useCooks } from "../hooks/useCooks";
import { CookCard } from "./CookCard";
import styles from "./CutCooks.module.css";

/** The "Your cooks" block of the cut page: the user's cooks of this cut. */
export function CutCooks({ cutId }: { cutId: string }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const cooks = useCooks({ cut: cutId, order: "last_cooked" });
  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <h3 id={headingId}>{t("cooks.cutCooks.title")}</h3>
      {cooks.data?.length === 0 && <p>{t("cooks.cutCooks.empty")}</p>}
      {cooks.data && cooks.data.length > 0 && (
        <ul className={styles.list} aria-labelledby={headingId}>
          {cooks.data.map((cook) => (
            <CookCard key={cook.id} cook={cook} language={i18n.language} />
          ))}
        </ul>
      )}
      <Link
        to={`/cooks/new?cut=${encodeURIComponent(cutId)}`}
        className={styles.new}
        onClick={() => dropDraft(draftKey())}
      >
        {t("cooks.cutCooks.new")}
      </Link>
    </section>
  );
}
