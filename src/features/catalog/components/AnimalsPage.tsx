import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useAnimals } from "../hooks/useCatalog";
import { useAddAnimal } from "../hooks/useCatalogMutations";
import { localName } from "../../../shared/catalog/localName";
import { AnimalSprite } from "../../../shared/catalog/AnimalSprite";
import styles from "./AnimalsPage.module.css";
import { CatalogSearch } from "./CatalogSearch";
import { NameAction } from "./NameForm";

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
                <AnimalSprite animal={animal} />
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
