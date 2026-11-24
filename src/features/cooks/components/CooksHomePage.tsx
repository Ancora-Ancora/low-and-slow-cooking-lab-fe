import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { pickCutHref } from "../../../shared/catalog/pick";
import type { CookListOrder } from "../api";
import { draftKey, dropDraft } from "../formDraft";
import { ApiError } from "../../../shared/api/errors";
import { useDebounced } from "../../../shared/hooks/useDebounced";
import { hasFilter } from "../hasFilter";
import { useCookFacets, useCooks, useSetCookOrder } from "../hooks/useCooks";
import { readOrder, saveOrder } from "../orderChoice";
import { CookFilters } from "./CookFilters";
import { CookCard } from "./CookCard";
import { SortableCookList } from "./SortableCookList";
import styles from "./CooksHomePage.module.css";

const ORDERS = [
  ["custom", "cooks.home.order.custom"],
  ["last_cooked", "cooks.home.order.lastCooked"],
  ["rating", "cooks.home.order.rating"],
] as const satisfies readonly (readonly [CookListOrder, string])[];

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX = 60;

export function CooksHomePage() {
  const { t, i18n } = useTranslation();
  const [order, setOrder] = useState(readOrder);
  const searchId = useId();
  const [text, setText] = useState("");
  const [chosenAnimal, setAnimal] = useState<string>();
  const [method, setMethod] = useState<string>();
  const q =
    useDebounced(text, SEARCH_DEBOUNCE_MS).trim().slice(0, SEARCH_MAX).trim() ||
    undefined;
  const facets = useCookFacets();
  // An animal the facets no longer list has no name to show: drop it.
  const animal = facets.data?.animals.some((a) => a.id === chosenAnimal)
    ? chosenAnimal
    : undefined;
  const params = { order, q, animal, method };
  const filtered = hasFilter(params);
  const cooks = useCooks(params);
  const setCookOrder = useSetCookOrder(params);
  // A placeholder is another list's data: reordering it would save the wrong ids.
  const reorderable =
    order === "custom" && !filtered && !cooks.isPlaceholderData;
  // A 409 only means the list was stale: the refetch already shows the order.
  const orderFailed =
    reorderable &&
    setCookOrder.isError &&
    !(
      setCookOrder.error instanceof ApiError &&
      setCookOrder.error.status === 409
    );

  function choose(next: CookListOrder) {
    setCookOrder.reset();
    setOrder(next);
    saveOrder(next);
  }

  return (
    <section className={styles.page}>
      <fieldset className={styles.orders}>
        <legend>{t("cooks.home.order.label")}</legend>
        {ORDERS.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="cooks-order"
              checked={order === value}
              onChange={() => choose(value)}
            />
            {t(label)}
          </label>
        ))}
      </fieldset>
      <div className={styles.search}>
        <label htmlFor={searchId}>{t("cooks.home.search")}</label>
        <input
          id={searchId}
          type="search"
          maxLength={SEARCH_MAX}
          value={text}
          onChange={(e) => {
            setCookOrder.reset();
            setText(e.target.value);
          }}
        />
      </div>
      <CookFilters
        facets={facets.data}
        animal={animal}
        method={method}
        onChange={(next) => {
          setCookOrder.reset();
          setAnimal(next.animal);
          setMethod(next.method);
        }}
      />
      {cooks.isError && <p role="alert">{t("cooks.home.error")}</p>}
      {orderFailed && <p role="alert">{t("cooks.home.reorderError")}</p>}
      {cooks.data?.length === 0 && (
        <div className={styles.empty}>
          {filtered ? (
            <p>{t("cooks.home.noMatch")}</p>
          ) : (
            <>
              <p>{t("cooks.home.empty")}</p>
              <Link
                to={pickCutHref()}
                className={styles.primary}
                onClick={() => dropDraft(draftKey())}
              >
                {t("cooks.home.newCook")}
              </Link>
            </>
          )}
        </div>
      )}
      {cooks.data && cooks.data.length > 0 && reorderable && (
        <SortableCookList
          cooks={cooks.data}
          onReorder={(next) => setCookOrder.mutate(next)}
        />
      )}
      {cooks.data && cooks.data.length > 0 && !reorderable && (
        <ul className={styles.list}>
          {cooks.data.map((cook) => (
            <CookCard key={cook.id} cook={cook} language={i18n.language} />
          ))}
        </ul>
      )}
      <Link to="/animals" className={styles.primary}>
        {t("cooks.home.browse")}
      </Link>
      <Link
        to={pickCutHref()}
        className={styles.fab}
        onClick={() => dropDraft(draftKey())}
        aria-label={t("cooks.home.newCook")}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Link>
    </section>
  );
}
