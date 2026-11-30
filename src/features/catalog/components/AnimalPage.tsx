import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { ApiError } from "../../../shared/api/errors";
import type { Animal } from "../api";
import { useAnimals, useChart } from "../hooks/useCatalog";
import {
  useAddCut,
  useDeleteAnimal,
  useRenameAnimal,
} from "../hooks/useCatalogMutations";
import { pickedCutHref, readPick } from "../../../shared/catalog/pick";
import { localName } from "../../../shared/catalog/localName";
import { preferredStyle, readStyle, saveStyle } from "../styleChoice";
import { deleteFailureText } from "./deleteFailure";
import styles from "./AnimalPage.module.css";
import { ButcherChart } from "./ButcherChart";
import { CutList } from "./CutList";
import { NameAction } from "./NameForm";
import { PickBanner } from "./PickBanner";
import { TwoColumns } from "../../../shared/layout/TwoColumns";

function AnimalView({ animal }: { animal: Animal }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const pick = readPick(params);
  const [stored, setStored] = useState(readStyle);
  const preferred = preferredStyle(stored, i18n.language);
  const ref =
    animal.charts.find((chart) => chart.style?.id === preferred) ??
    animal.charts[0];
  const [active, setActive] = useState<number | null>(null);
  const { data: chart } = useChart(ref.id);
  const addCut = useAddCut(ref.id);
  const rename = useRenameAnimal(animal.id);
  const remove = useDeleteAnimal(
    animal.id,
    animal.charts.map((c) => c.id),
    () => void navigate("/animals", { replace: true }),
  );
  const choices = animal.charts.filter((c) => c.style !== null);

  function choose(style: string) {
    saveStyle(style);
    setStored(style);
    setActive(null);
  }

  function removeAnimal() {
    if (!window.confirm(t("catalog.edit.confirmDeleteAnimal"))) return;
    remove.mutate();
  }

  const styleSelector = choices.length > 1 && (
    <div
      role="radiogroup"
      aria-label={t("catalog.animal.style")}
      className={styles.styles}
    >
      {choices.map(({ style }) => (
        <label key={style!.id} className={styles.style}>
          <input
            type="radio"
            name="style"
            checked={style!.id === ref.style?.id}
            onChange={() => choose(style!.id)}
          />
          {localName(style!.names, i18n.language)}
        </label>
      ))}
    </div>
  );
  const addCutAction = (
    <NameAction
      button={t("catalog.edit.addCut")}
      onSubmit={addCut.mutateAsync}
      onDone={() => undefined}
    />
  );

  return (
    <section>
      {pick && <PickBanner pick={pick} />}
      <h2>{localName(animal.names, i18n.language)}</h2>
      {animal.custom && (
        <div className={styles.actions}>
          <NameAction
            button={t("catalog.edit.rename")}
            initial={localName(animal.names, i18n.language)}
            onSubmit={rename.mutateAsync}
            onDone={() => undefined}
          />
          <button
            type="button"
            className={styles.action}
            disabled={remove.isPending}
            onClick={removeAnimal}
          >
            {t("catalog.edit.delete")}
          </button>
          {remove.isError && (
            <p role="alert">{deleteFailureText(remove.error, t)}</p>
          )}
        </div>
      )}
      {ref.style !== null ? (
        <TwoColumns
          layout="media"
          start={
            <>
              {styleSelector}
              {chart && (
                <ButcherChart
                  chartId={chart.id}
                  cuts={chart.cuts}
                  highlight={
                    active !== null &&
                    chart.cuts.some((c) => c.number === active && c.has_area)
                      ? [active]
                      : []
                  }
                  onSelect={(cutId) =>
                    void navigate(
                      pick ? pickedCutHref(cutId, pick) : `/cuts/${cutId}`,
                    )
                  }
                />
              )}
            </>
          }
          end={
            chart && (
              <>
                <CutList cuts={chart.cuts} pick={pick} onActive={setActive} />
                {addCutAction}
              </>
            )
          }
        />
      ) : (
        <>
          {styleSelector}
          {chart && (
            <>
              <CutList cuts={chart.cuts} pick={pick} />
              {addCutAction}
            </>
          )}
        </>
      )}
    </section>
  );
}

/** `/animals/:animalId`: style selector, butcher chart and cut list. */
export function AnimalPage() {
  const { animalId } = useParams();
  const { data: animals } = useAnimals();
  if (!animals) return null;
  const animal = animals.find((a) => a.id === animalId);
  if (!animal || animal.charts.length === 0) {
    throw new ApiError(404, { title: "Not Found" });
  }
  return <AnimalView key={animal.id} animal={animal} />;
}
