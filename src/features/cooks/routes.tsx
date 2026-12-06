import type { RouteObject } from "react-router";
import { CookFormPage } from "./components/CookFormPage";
import { CookingFormPage } from "./components/CookingFormPage";
import { CooksHomePage } from "./components/CooksHomePage";
import { CookRedirect } from "./components/CookRedirect";
import { SessionFormPage } from "./components/SessionFormPage";
import { SessionPage } from "./components/SessionPage";

// `cooks/new` before `cooks/:cookId`, so "new" is never read as a cook id.
export const cooksRoutes: RouteObject[] = [
  { index: true, element: <CooksHomePage /> },
  { path: "cooks/new", element: <CookingFormPage /> },
  { path: "cooks/:cookId", element: <CookRedirect /> },
  { path: "cooks/:cookId/edit", element: <CookFormPage /> },
  { path: "cooks/:cookId/sessions/:sessionId", element: <SessionPage /> },
  {
    path: "cooks/:cookId/sessions/:sessionId/edit",
    element: <SessionFormPage />,
  },
];
