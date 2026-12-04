import type { Cook } from "../features/cooks/api";

/** A `Cook` body for `/api/cooks/...`; override what a test needs. */
export function cookFixture(overrides: Partial<Cook> = {}): Cook {
  return {
    id: "c1",
    number: 1,
    name: null,
    method: "Smoked",
    cooking_temperature_c: null,
    core_temperature_c: null,
    cooking_time_min: null,
    rating: null,
    notes: null,
    favorite: false,
    session_count: 1,
    last_cooked: "2026-11-15",
    created_at: "2026-11-15T10:00:00Z",
    updated_at: "2026-11-15T10:00:00Z",
    cut: {
      id: "beef-italian-7",
      number: 7,
      names: { it: "Punta di petto", en: "Brisket" },
      synonyms: { it: [], en: [] },
      custom: false,
      has_area: true,
      parts: [],
      chart: {
        id: "beef-italian",
        animal: {
          id: "beef",
          names: { it: "Manzo", en: "Beef" },
          custom: false,
        },
        style: { id: "italian", names: { it: "Italiano", en: "Italian" } },
      },
    },
    ...overrides,
  };
}
