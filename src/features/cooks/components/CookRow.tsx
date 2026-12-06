import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { formatMeasure, type Units } from "../../../shared/units/units";
import type { Cook } from "../api";
import { draftKey, dropDraft } from "../formDraft";
import {
  COOKS_QUERY_KEY,
  useCook,
  useDeleteCook,
  useUpdateCook,
} from "../hooks/useCooks";
import { paramsLine } from "../paramsLine";
import { formatSessionDay } from "../sessionDay";
import { Flame, Flames } from "./Flames";
import styles from "./CookRow.module.css";

/** The sessions of an open cook, latest first, each opening its page. */
function Sessions({
  cookId,
  units,
  language,
}: {
  cookId: string;
  units: Units;
  language: string;
}) {
  // A cook that is gone (its last session deleted, or joined into another)
  // renders nothing instead of sending its 404 to the error page.
  const { data } = useCook(cookId, { missingOk: true });
  if (!data) return null;
  return (
    <ul className={styles.sessions}>
      {data.sessions.map((session) => (
        <li key={session.id}>
          <Link
            className={styles.session}
            to={`/cooks/${cookId}/sessions/${session.id}`}
          >
            <span>{formatSessionDay(session.day, language)}</span>
            <span>
              {session.weight_kg === null
                ? ""
                : formatMeasure(
                    "weight_kg",
                    session.weight_kg,
                    units,
                    language,
                  )}
            </span>
            <span>
              {session.rating !== null && <Flames rating={session.rating} />}
            </span>
            {session.notes !== null && (
              <span className={styles.note}>{session.notes}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * One cook of the cut page: a row that opens onto its sessions, notes and
 * actions. `scrollTo` brings the row into view when it mounts.
 */
export function CookRow({
  cook,
  cutId,
  open,
  scrollTo,
  units,
  language,
  onToggle,
}: {
  cook: Cook;
  cutId: string;
  open: boolean;
  scrollTo: boolean;
  units: Units;
  language: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLLIElement>(null);
  const update = useUpdateCook(cook.id);
  const queryClient = useQueryClient();
  const [gone, setGone] = useState(false);
  // The cut page stays, so there is nowhere to leave to: the row goes at once
  // and the lists refresh, after the cook's own query is dropped so that
  // nothing asks for it again and gets its 404.
  const remove = useDeleteCook(cook.id, () => {
    setGone(true);
    queryClient.removeQueries({
      queryKey: [...COOKS_QUERY_KEY, "cook", cook.id],
    });
    void queryClient.invalidateQueries({ queryKey: COOKS_QUERY_KEY });
  });

  useEffect(() => {
    if (scrollTo) ref.current?.scrollIntoView?.({ block: "start" });
  }, [scrollTo]);

  function removeCook() {
    const message = t("cooks.row.confirmDelete", {
      number: cook.number,
      count: cook.session_count,
    });
    if (!window.confirm(message)) return;
    remove.mutate();
  }

  if (gone) return null;
  return (
    <li ref={ref} className={styles.row}>
      <div className={styles.head}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          onClick={onToggle}
        >
          <span
            className={styles.badge}
            aria-label={t("cooks.row.number", { number: cook.number })}
          >
            {cook.number}
          </span>
          <span className={styles.text}>
            <span className={styles.params}>
              {paramsLine(cook, units, {
                locale: language,
                core: t("cooks.row.core"),
              })}
            </span>
            <span className={styles.meta}>
              <span>{cook.method}</span>
              <span>
                {t("cooks.row.sessions", { count: cook.session_count })}
              </span>
              {cook.rating !== null && <Flames rating={cook.rating} />}
              <time dateTime={cook.last_cooked}>
                {formatSessionDay(cook.last_cooked, language)}
              </time>
            </span>
          </span>
          <span className={styles.chevron} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.favorite}
          aria-pressed={cook.favorite}
          aria-label={t("cooks.row.favorite")}
          disabled={update.isPending}
          onClick={() => update.mutate({ favorite: !cook.favorite })}
        >
          <Flame />
        </button>
      </div>
      {open && (
        <div className={styles.body}>
          <Sessions cookId={cook.id} units={units} language={language} />
          {cook.notes !== null && (
            <p className={styles.notes}>
              <strong>{t("cooks.field.notes")}</strong> {cook.notes}
            </p>
          )}
          <div className={styles.actions}>
            <Link
              className={styles.action}
              to={`/cooks/new?cut=${encodeURIComponent(cutId)}&from=${encodeURIComponent(cook.id)}`}
              onClick={() => dropDraft(draftKey())}
            >
              {t("cooks.row.cookedAgain")}
            </Link>
            <Link
              className={styles.action}
              to={`/cooks/${cook.id}/edit`}
              onClick={() => dropDraft(draftKey(cook.id))}
            >
              {t("cooks.row.edit")}
            </Link>
            <button
              type="button"
              className={styles.action}
              disabled={remove.isPending}
              onClick={removeCook}
            >
              {t("cooks.row.delete")}
            </button>
          </div>
          {(update.isError || remove.isError) && (
            <p role="alert">{t("cooks.row.error")}</p>
          )}
        </div>
      )}
    </li>
  );
}
