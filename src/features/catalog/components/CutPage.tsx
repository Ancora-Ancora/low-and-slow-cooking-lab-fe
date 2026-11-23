import type { ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import type { CutDetail } from "../api";
import { useChart, useCut } from "../hooks/useCatalog";
import { useDeleteCut, useRenameCut } from "../hooks/useCatalogMutations";
import { localName } from "../../../shared/catalog/localName";
import { saveStyle } from "../styleChoice";
import { ButcherChart } from "./ButcherChart";
import { NameAction } from "./NameForm";
import { deleteFailureText } from "./deleteFailure";
import styles from "./CutPage.module.css";

/** A block a feature adds under the cut's facts. */
export type CutPageExtra = ComponentType<{ cutId: string }>;

function CutView({ cut, Extra }: { cut: CutDetail; Extra?: CutPageExtra }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const rename = useRenameCut(cut.id);
  // The animal page opens the session's style: make it this cut's style.
  const keepStyle = () => {
    if (cut.chart.style) saveStyle(cut.chart.style.id);
  };
  const remove = useDeleteCut(cut.id, cut.chart.id, () => {
    keepStyle();
    void navigate(`/animals/${cut.chart.animal.id}`, { replace: true });
  });
  const own = i18n.language.startsWith("it") ? "it" : "en";
  const other = own === "it" ? "en" : "it";
  const synonyms = [...cut.synonyms[own], ...cut.synonyms[other]];
  const hasDrawing = cut.chart.style !== null;
  const showChart = hasDrawing && (cut.has_area || cut.parts.length > 0);
  const { data: chart } = useChart(cut.chart.id, { enabled: showChart });
  const highlight = cut.has_area
    ? [cut.number]
    : (chart?.cuts ?? [])
        .filter((c) => cut.parts.includes(c.id))
        .map((c) => c.number);

  function removeCut() {
    if (!window.confirm(t("catalog.edit.confirmDeleteCut"))) return;
    remove.mutate();
  }

  return (
    <section>
      <h2>{localName(cut.names, i18n.language)}</h2>
      {cut.custom && (
        <div className={styles.actions}>
          <NameAction
            button={t("catalog.edit.rename")}
            initial={localName(cut.names, i18n.language)}
            onSubmit={rename.mutateAsync}
            onDone={() => undefined}
          />
          <button
            type="button"
            className={styles.action}
            disabled={remove.isPending}
            onClick={removeCut}
          >
            {t("catalog.edit.delete")}
          </button>
          {remove.isError && (
            <p role="alert">{deleteFailureText(remove.error, t)}</p>
          )}
        </div>
      )}
      <dl className={styles.facts}>
        <dt>{t("catalog.cut.number")}</dt>
        <dd>{cut.number}</dd>
        <dt>{t("catalog.cut.animal")}</dt>
        <dd>
          <Link to={`/animals/${cut.chart.animal.id}`} onClick={keepStyle}>
            {localName(cut.chart.animal.names, i18n.language)}
          </Link>
        </dd>
        {cut.chart.style && (
          <>
            <dt>{t("catalog.cut.style")}</dt>
            <dd>{localName(cut.chart.style.names, i18n.language)}</dd>
          </>
        )}
      </dl>
      {Extra && <Extra cutId={cut.id} />}
      {synonyms.length > 0 && (
        <>
          <h3>{t("catalog.cut.synonyms")}</h3>
          <ul>
            {synonyms.map((s, i) => (
              <li key={`${i}-${s}`}>{s}</li>
            ))}
          </ul>
        </>
      )}
      {showChart && chart && (
        <ButcherChart
          chartId={chart.id}
          cuts={chart.cuts}
          highlight={highlight}
          onSelect={(cutId) => void navigate(`/cuts/${cutId}`)}
        />
      )}
    </section>
  );
}

/** `/cuts/:cutId`: the cut's facts, synonyms and its place on the chart. */
export function CutPage({ extra }: { extra?: CutPageExtra }) {
  const { cutId = "" } = useParams();
  const { data: cut } = useCut(cutId);
  if (!cut) return null;
  return <CutView key={cut.id} cut={cut} Extra={extra} />;
}
