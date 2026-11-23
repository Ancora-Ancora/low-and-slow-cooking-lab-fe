import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { SEARCH_MAX, useAnimals, useCatalogSearch } from "../hooks/useCatalog";
import { useAddAnimal } from "../hooks/useCatalogMutations";
import { useDebounced } from "../../../shared/hooks/useDebounced";
import {
  pickedCutHref,
  readPick,
  withPick,
} from "../../../shared/catalog/pick";
import { localName } from "../../../shared/catalog/localName";
import styles from "./CatalogSearch.module.css";
import { ChartPicker } from "./ChartPicker";
import { failureOf, type Failure } from "./failure";
import { FailureNotice } from "./NameForm";

const DEBOUNCE_MS = 300;

/** The search field of `/animals`: results while typing, and offers to add what is not found. */
export function CatalogSearch() {
  const { t, i18n } = useTranslation();
  const inputId = useId();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const pick = readPick(params);
  const cutHref = (cutId: string) =>
    pick ? pickedCutHref(cutId, pick) : `/cuts/${cutId}`;
  const [text, setText] = useState("");
  const q = useDebounced(text, DEBOUNCE_MS).trim();
  const search = useCatalogSearch(q);
  const { data: animals } = useAnimals();
  const addAnimal = useAddAnimal();
  const [picking, setPicking] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const searchable = q.length >= 1 && q.length <= SEARCH_MAX;
  const result = searchable ? search.data : undefined;
  // Offers only for the text the results answer: not while it is still being
  // debounced, and not while a previous result is kept during the next request.
  const settled =
    result !== undefined && !search.isPlaceholderData && text.trim() === q;
  const offer = settled && !result.exact;

  return (
    <div className={styles.search}>
      <label htmlFor={inputId} className={styles.label}>
        {t("catalog.search.label")}
      </label>
      <input
        id={inputId}
        type="search"
        className={styles.input}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setPicking(false);
          setFailure(null);
        }}
      />
      {result && (result.animals.length > 0 || result.cuts.length > 0) && (
        <ul className={styles.list} aria-label={t("catalog.search.results")}>
          {result.animals.map((animal) => (
            <li key={`a-${animal.id}`}>
              <Link
                to={withPick(`/animals/${animal.id}`, pick)}
                className={styles.row}
              >
                {localName(animal.names, i18n.language)}
              </Link>
            </li>
          ))}
          {result.cuts.map((cut) => (
            <li key={`c-${cut.id}`}>
              <Link to={cutHref(cut.id)} className={styles.row}>
                {[
                  localName(cut.names, i18n.language),
                  localName(cut.chart.animal.names, i18n.language),
                  cut.chart.style &&
                    localName(cut.chart.style.names, i18n.language),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {searchable && search.isError && (
        <p role="alert">{t("catalog.search.error")}</p>
      )}
      {offer && (
        <div className={styles.list}>
          <button
            type="button"
            className={styles.button}
            disabled={addAnimal.isPending}
            onClick={() => {
              setFailure(null);
              addAnimal.mutateAsync(q).then(
                (animal) =>
                  void navigate(withPick(`/animals/${animal.id}`, pick)),
                (error: unknown) => setFailure(failureOf(error)),
              );
            }}
          >
            {t("catalog.search.addAnimal", { name: q })}
          </button>
          <button
            type="button"
            className={styles.button}
            onClick={() => setPicking(true)}
          >
            {t("catalog.search.addCut", { name: q })}
          </button>
          {picking && animals && (
            <ChartPicker
              animals={animals}
              name={q}
              onDone={(cut) => void navigate(cutHref(cut.id))}
            />
          )}
          {failure && <FailureNotice failure={failure} />}
        </div>
      )}
    </div>
  );
}
