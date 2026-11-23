import type { components } from "../api/schema";
import styles from "./AnimalSprite.module.css";

// Inline, not <img>: an SVG in an <img> cannot read the theme's CSS tokens.
const sprites = import.meta.glob<string>("./sprites/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

function spriteId(
  animal: Pick<components["schemas"]["Animal"], "id" | "custom">,
): string {
  if (animal.custom) return "custom";
  return `./sprites/${animal.id}.svg` in sprites ? animal.id : "custom";
}

/** The animal's tile icon, decorative: the tile shows the name as text. */
export function AnimalSprite({
  animal,
}: {
  animal: Pick<components["schemas"]["Animal"], "id" | "custom">;
}) {
  const id = spriteId(animal);
  return (
    <span
      className={styles.sprite}
      data-sprite={id}
      aria-hidden="true"
      // Bundled asset (shared/catalog/sprites), never user input.
      dangerouslySetInnerHTML={{
        __html: sprites[`./sprites/${id}.svg`],
      }}
    />
  );
}
