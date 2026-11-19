import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../../../shared/api/errors";
import type { Animal } from "../api";
import { useAnimals, useChart } from "../hooks/useCatalog";
import {
  useAddCut,
  useDeleteAnimal,
  useRenameAnimal,
} from "../hooks/useCatalogMutations";
import { localName } from "../../../shared/catalog/localName";
import { readStyle, saveStyle } from "../styleChoice";
import styles from "./AnimalPage.module.css";
import { ButcherChart } from "./ButcherChart";
import { CutList } from "./CutList";
import { NameAction } from "./NameForm";

function AnimalView({ animal }: { animal: Animal }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [stored, setStored] = useState(readStyle);
  const preferred =
    stored ?? (i18n.language.startsWith("it") ? "italian" : "american");
  const ref =
    animal.charts.find((chart) => chart.style?.id === preferred) ??
    animal.charts[0];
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
  }

  function removeAnimal() {
    if (!window.confirm(t("catalog.edit.confirmDeleteAnimal"))) return;
    remove.mutate();
  }

  return (
    <section>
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
          {remove.isError && <p role="alert">{t("catalog.edit.error")}</p>}
        </div>
      )}
      {choices.length > 1 && (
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
      )}
      {chart && (
        <>
          {ref.style !== null && (
            <ButcherChart
              chartId={chart.id}
              cuts={chart.cuts}
              onSelect={(cutId) => void navigate(`/cuts/${cutId}`)}
            />
          )}
          <CutList cuts={chart.cuts} />
          <NameAction
            button={t("catalog.edit.addCut")}
            onSubmit={addCut.mutateAsync}
            onDone={() => undefined}
          />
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
