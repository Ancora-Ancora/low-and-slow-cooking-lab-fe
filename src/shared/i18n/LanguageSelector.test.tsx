import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatusPage } from "../../features/health/components/StatusPage";
import { stubFetchHanging } from "../../test/fetch";
import { renderWithProviders } from "../../test/render";
import { initI18n, useLanguageSwitch } from "./index";
import { LanguageSelector } from "./LanguageSelector";

function Harness() {
  const { language, switchTo } = useLanguageSwitch();
  return (
    <>
      <LanguageSelector value={language} onChange={switchTo} />
      <StatusPage />
    </>
  );
}

describe("language", () => {
  afterEach(async () => {
    await act(() => initI18n("en").changeLanguage("en"));
    document.documentElement.lang = "";
    vi.unstubAllGlobals();
  });

  it("test interface in English", () => {
    initI18n("en");
    stubFetchHanging();
    renderWithProviders(<StatusPage />);
    expect(screen.getByText("Checking backend…")).toBeInTheDocument();
  });

  it("test interface in Italian", () => {
    initI18n("it");
    stubFetchHanging();
    renderWithProviders(<StatusPage />);
    expect(screen.getByText("Verifica del backend…")).toBeInTheDocument();
  });

  it("test switch language without a reload", async () => {
    initI18n("it");
    stubFetchHanging();
    renderWithProviders(<Harness />);
    expect(screen.getByText("Verifica del backend…")).toBeInTheDocument();
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Lingua" }),
      "English",
    );
    expect(screen.getByText("Checking backend…")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
  });

  it("shows each language in its own name", () => {
    initI18n("en");
    render(<LanguageSelector value="en" onChange={() => {}} />);
    expect(
      screen.getByRole("option", { name: "Italiano" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "English" })).toBeInTheDocument();
  });
});
