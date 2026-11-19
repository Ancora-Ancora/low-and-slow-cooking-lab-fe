import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "../../../shared/i18n";
import { CookFilters } from "./CookFilters";

const facets = { animals: [], methods: ["Oven"] };

describe("CookFilters", () => {
  beforeEach(() => initI18n("it"));

  it("keeps a chosen method pressed when the facets no longer list it", async () => {
    const onChange = vi.fn();
    render(
      <CookFilters
        facets={facets}
        animal={undefined}
        method="Smoker"
        onChange={onChange}
      />,
    );
    const chip = screen.getByRole("button", { name: "Smoker" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(chip);
    expect(onChange).toHaveBeenCalledWith({
      animal: undefined,
      method: undefined,
    });
  });
});
