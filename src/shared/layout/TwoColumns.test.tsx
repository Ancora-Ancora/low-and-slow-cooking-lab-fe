import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import styles from "./TwoColumns.module.css";
import { TwoColumns } from "./TwoColumns";

describe("TwoColumns", () => {
  it("renders start before end with the two-columns marker", () => {
    const { container, getByText } = render(
      <TwoColumns layout="sidebar" start={<p>A</p>} end={<p>B</p>} />,
    );
    expect(container.firstElementChild).toHaveAttribute(
      "data-layout",
      "two-columns",
    );
    const position = getByText("A").compareDocumentPosition(getByText("B"));
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each(["sidebar", "media"] as const)(
    "applies the shape class for %s",
    (layout) => {
      const { container } = render(
        <TwoColumns layout={layout} start={<p>A</p>} end={<p>B</p>} />,
      );
      expect(container.firstElementChild).toHaveClass(styles[layout]);
    },
  );
});
