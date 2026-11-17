import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import { getLanguageChoice, initI18n, resolveLanguage } from "../shared/i18n";
import "./theme.css";
import "./index.css";
import { AppProviders } from "./providers";
import { routes } from "./router";

initI18n(
  resolveLanguage({
    saved: null,
    choice: getLanguageChoice(),
    browser: navigator.languages,
  }),
);

const router = createBrowserRouter(routes);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
