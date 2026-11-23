import type { Me } from "../features/account/api";

/** A signed-in user body for `GET /api/me`; override what a test needs. */
export function meFixture(overrides: Partial<Me> = {}): Me {
  return {
    display_name: "Matteo",
    language: "en",
    units: "metric",
    ...overrides,
  };
}
