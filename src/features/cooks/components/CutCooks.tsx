import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useOutletContext, useSearchParams } from "react-router";
import type { components } from "../../../shared/api/schema";
import { unitsOf } from "../../../shared/units/units";
import { draftKey, dropDraft } from "../formDraft";
import { useCooks } from "../hooks/useCooks";
import { CookRow } from "./CookRow";
import { WakeLockToggle } from "./WakeLockToggle";
import styles from "./CutCooks.module.css";

type Me = components["schemas"]["Me"];

/**
 * The cut page's cooks: the screen-on toggle, "Cook", and one accordion row
 * per cook, latest first. The open row is the cook numbered in `?cook=`, else
 * the latest; a click opens another until the address names one again.
 */
export function CutCooks({ cutId }: { cutId: string }) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const me = useOutletContext<Me>();
  const [params] = useSearchParams();
  const cooks = useCooks({ cut: cutId, order: "last_cooked" });
  // The user's choice only counts for the address it was made at.
  const [chosen, setChosen] = useState<{
    at: string | null;
    number: number | null;
  } | null>(null);

  const named = params.get("cook");
  const namedCook = cooks.data?.find((cook) => String(cook.number) === named);
  const fallback = namedCook?.number ?? cooks.data?.[0]?.number ?? null;
  const openNumber =
    chosen !== null && chosen.at === named ? chosen.number : fallback;

  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <WakeLockToggle />
      <div className={styles.head}>
        <h3 id={headingId}>{t("cooks.cutCooks.title")}</h3>
        <Link
          to={`/cooks/new?cut=${encodeURIComponent(cutId)}`}
          className={styles.new}
          onClick={() => dropDraft(draftKey())}
        >
          {t("cooks.cutCooks.new")}
        </Link>
      </div>
      {cooks.data?.length === 0 && <p>{t("cooks.cutCooks.empty")}</p>}
      {cooks.data && cooks.data.length > 0 && (
        <ul className={styles.list} aria-labelledby={headingId}>
          {cooks.data.map((cook) => (
            <CookRow
              key={cook.id}
              cook={cook}
              cutId={cutId}
              open={openNumber === cook.number}
              scrollTo={namedCook?.id === cook.id}
              units={unitsOf(me)}
              language={i18n.language}
              onToggle={() =>
                setChosen({
                  at: named,
                  number: openNumber === cook.number ? null : cook.number,
                })
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}
