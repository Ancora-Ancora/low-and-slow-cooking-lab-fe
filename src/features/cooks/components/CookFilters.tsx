import { useTranslation } from "react-i18next";
import { localName } from "../../../shared/catalog/localName";
import type { CookFacets } from "../api";
import styles from "./CookFilters.module.css";

type Props = {
  facets: CookFacets | undefined;
  animal: string | undefined;
  method: string | undefined;
  onChange: (next: { animal?: string; method?: string }) => void;
};

/** Toggle chips: one animal and one method at a time; choosing the chosen one clears it. */
export function CookFilters({ facets, animal, method, onChange }: Props) {
  const { t, i18n } = useTranslation();
  if (!facets) return null;
  // A chosen method the facets no longer list stays as a pressed chip, so the
  // filter can always be seen and cleared.
  const methods =
    method && !facets.methods.includes(method)
      ? [...facets.methods, method]
      : facets.methods;
  const toggle = (current: string | undefined, value: string) =>
    current === value ? undefined : value;
  return (
    <>
      {facets.animals.length > 0 && (
        <div
          role="group"
          aria-label={t("cooks.home.filter.animal")}
          className={styles.chips}
        >
          {facets.animals.map((a) => (
            <button
              key={a.id}
              type="button"
              className={styles.chip}
              aria-pressed={animal === a.id}
              onClick={() => onChange({ animal: toggle(animal, a.id), method })}
            >
              {localName(a.names, i18n.language)}
            </button>
          ))}
        </div>
      )}
      {methods.length > 0 && (
        <div
          role="group"
          aria-label={t("cooks.home.filter.method")}
          className={styles.chips}
        >
          {methods.map((m) => (
            <button
              key={m}
              type="button"
              className={styles.chip}
              aria-pressed={method === m}
              onClick={() => onChange({ animal, method: toggle(method, m) })}
            >
              {m}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
