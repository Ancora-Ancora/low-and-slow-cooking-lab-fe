import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import type { Animal, Cut } from "../api";
import { useAnimals } from "../hooks/useCatalog";
import { useAddAnimal } from "../hooks/useCatalogMutations";
import { readPick, withPick } from "../../../shared/catalog/pick";
import { localName } from "../../../shared/catalog/localName";
import { AnimalSprite } from "../../../shared/catalog/AnimalSprite";
import styles from "./AnimalsPage.module.css";
import { CatalogSearch } from "./CatalogSearch";
import { NameAction } from "./NameForm";
import { PickBanner } from "./PickBanner";
import { ButcherChart } from "./ButcherChart";
import { hasDrawing } from "../drawings/bundled";
import { preferredStyle, readStyle } from "../styleChoice";

const NO_CUTS: Cut[] = [];

function Miniature({ animal, language }: { animal: Animal; language: string }) {
  const style = preferredStyle(readStyle(), language);
  const chart =
    animal.charts.find((c) => c.style?.id === style) ?? animal.charts[0];
  if (animal.custom || !chart || !hasDrawing(chart.id))
    return <AnimalSprite animal={animal} />;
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
  const [params] = useSearchParams();
  const pick = readPick(params);
  const add = useAddAnimal();
  return (
    <section>
      {pick && <PickBanner pick={pick} />}
      <h2>{t("catalog.animals.title")}</h2>
      <CatalogSearch />
      {animals && (
        <ul className={styles.grid}>
          {animals.map((animal) => (
            <li key={animal.id}>
              <Link
                to={withPick(`/animals/${animal.id}`, pick)}
                className={styles.tile}
              >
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
        onDone={(animal) =>
          void navigate(withPick(`/animals/${animal.id}`, pick))
        }
      />
    </section>
  );
}
