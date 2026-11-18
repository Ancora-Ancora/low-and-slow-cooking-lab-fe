import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Animal, CutDetail } from "../api";
import { useAddCut } from "../hooks/useCatalogMutations";
import { localName } from "../localName";
import { failureOf, type Failure } from "./failure";
import { FailureNotice } from "./NameForm";
import styles from "./CatalogSearch.module.css";

interface ChartPickerProps {
  animals: Animal[];
  /** The name of the cut to add. */
  name: string;
  onDone: (cut: CutDetail) => void;
}

/** Every butcher chart the user can see, labelled "animal · style"; picking one adds the cut there. */
export function ChartPicker({ animals, name, onDone }: ChartPickerProps) {
  const { t, i18n } = useTranslation();
  const [failure, setFailure] = useState<Failure | null>(null);
  return (
    <div>
      <p className={styles.hint}>{t("catalog.search.pickChart")}</p>
      <ul className={styles.list}>
        {animals.flatMap((animal) =>
          animal.charts.map((chart) => {
            const animalName = localName(animal.names, i18n.language);
            const label = chart.style
              ? `${animalName} · ${localName(chart.style.names, i18n.language)}`
              : animalName;
            return (
              <li key={chart.id}>
                <ChartChoice
                  chartId={chart.id}
                  label={label}
                  name={name}
                  onDone={onDone}
                  onFailure={setFailure}
                />
              </li>
            );
          }),
        )}
      </ul>
      {failure && <FailureNotice failure={failure} />}
    </div>
  );
}

function ChartChoice(props: {
  chartId: string;
  label: string;
  name: string;
  onDone: (cut: CutDetail) => void;
  onFailure: (failure: Failure) => void;
}) {
  const add = useAddCut(props.chartId);
  return (
    <button
      type="button"
      className={styles.button}
      disabled={add.isPending}
      onClick={() => {
        add
          .mutateAsync(props.name)
          .then(props.onDone, (error: unknown) =>
            props.onFailure(failureOf(error)),
          );
      }}
    >
      {props.label}
    </button>
  );
}
