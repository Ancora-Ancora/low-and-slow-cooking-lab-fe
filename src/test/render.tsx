import { render, type RenderResult } from "@testing-library/react";
import { StrictMode, type ReactElement } from "react";
import { AppProviders } from "../app/providers";
import { createQueryClient } from "../app/queryClient";

export function renderWithProviders(ui: ReactElement): RenderResult {
  return render(
    <StrictMode>
      <AppProviders client={createQueryClient()}>{ui}</AppProviders>
    </StrictMode>,
  );
}
