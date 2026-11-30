import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { pickCutHref } from "../../../shared/catalog/pick";
import { TwoColumns } from "../../../shared/layout/TwoColumns";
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
const METHOD_MAX = 40;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

/** A value read from the URL, cleaned the way the be's range accepts it. */
function clean(value: string, max: number): string | undefined {
  return (
    value.replace(CONTROL_CHARS, "").trim().slice(0, max).trim() || undefined
  );
}

export function CooksHomePage() {
  const { t, i18n } = useTranslation();
  const [order, setOrder] = useState(readOrder);
  const searchId = useId();
  // The search and chips live in the URL, so they survive opening a cook and a reload.
  const [searchParams, setSearchParams] = useSearchParams();
  const urlText = searchParams.get("q") ?? "";
  // The input keeps its own text: the router applies a search change later,
  // so an input bound to the URL would get the old text back after each key
  // (the caret jumps, an IME composition breaks).
  const [text, setText] = useState(urlText);
  const typed = useDebounced(text, SEARCH_DEBOUNCE_MS);
  const [seenUrlText, setSeenUrlText] = useState(urlText);
  if (urlText !== seenUrlText) {
    setSeenUrlText(urlText);
    // Not the debounced write landing: back, forward or a link changed `q`.
    if (urlText !== typed) setText(urlText);
  }
  const chosenAnimal = searchParams.get("animal") || undefined;
  const method = clean(searchParams.get("method") ?? "", METHOD_MAX);
  function writeParams(next: Record<string, string | undefined>) {
    setSearchParams(
      (prev) => {
        const merged = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(next)) {
          if (value) merged.set(key, value);
          else merged.delete(key);
        }
        return merged;
      },
      { replace: true },
    );
  }
  useEffect(() => {
    // Only the debounced text reaches the URL: one write, one list request.
    if (typed !== urlText) writeParams({ q: typed });
    // Only a new debounced text writes; the URL's own changes re-sync `text`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);
  const q = clean(urlText, SEARCH_MAX);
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
      <TwoColumns
        layout="sidebar"
        start={
          <div className={styles.controls}>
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
                writeParams({ animal: next.animal, method: next.method });
              }}
            />
          </div>
        }
        end={
          <div className={styles.results}>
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
              <ul className={`${styles.list} ${styles.grid}`}>
                {cooks.data.map((cook) => (
                  <CookCard
                    key={cook.id}
                    cook={cook}
                    language={i18n.language}
                  />
                ))}
              </ul>
            )}
          </div>
        }
      />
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
