import type { RouteObject } from "react-router";
import { CookFormPage } from "./components/CookFormPage";
import { CookPage } from "./components/CookPage";

// `cooks/new` before `cooks/:cookId`, so "new" is never read as a cook id.
export const cooksRoutes: RouteObject[] = [
  { path: "cooks/new", element: <CookFormPage /> },
  { path: "cooks/:cookId", element: <CookPage /> },
  { path: "cooks/:cookId/edit", element: <CookFormPage /> },
];
