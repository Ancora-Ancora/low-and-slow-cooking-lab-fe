import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import type { Animal, Cut } from "../api";
import { useAnimals } from "../hooks/useCatalog";
import { useAddAnimal } from "../hooks/useCatalogMutations";
import { localName } from "../../../shared/catalog/localName";
import { AnimalSprite } from "../../../shared/catalog/AnimalSprite";
import styles from "./AnimalsPage.module.css";
import { CatalogSearch } from "./CatalogSearch";
import { NameAction } from "./NameForm";
import { ButcherChart } from "./ButcherChart";
import { preferredStyle, readStyle } from "../styleChoice";

const NO_CUTS: Cut[] = [];

function Miniature({ animal, language }: { animal: Animal; language: string }) {
  const style = preferredStyle(readStyle(), language);
  const chart =
    animal.charts.find((c) => c.style?.id === style) ?? animal.charts[0];
  if (!chart) return <AnimalSprite animal={animal} />;
  return (
    <div className={styles.miniature} aria-hidden="true">
      <ButcherChart chartId={chart.id} cuts={NO_CUTS} />
    </div>
  );
}

/** `/animals`: every animal the user can see, in the order the be gives. */
export function AnimalsPage() {
  const { t, i18n } = useTranslation();
  const { data: animals } = useAnimals();
  const navigate = useNavigate();
  const add = useAddAnimal();
  return (
    <section>
      <h2>{t("catalog.animals.title")}</h2>
      <CatalogSearch />
      {animals && (
        <ul className={styles.grid}>
          {animals.map((animal) => (
            <li key={animal.id}>
              <Link to={`/animals/${animal.id}`} className={styles.tile}>
                <Miniature animal={animal} language={i18n.language} />
                <span>{localName(animal.names, i18n.language)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <NameAction
        button={t("catalog.edit.addAnimal")}
        onSubmit={add.mutateAsync}
        onDone={(animal) => void navigate(`/animals/${animal.id}`)}
      />
    </section>
  );
}
