import type { RouteObject } from "react-router";
import { CookFormPage } from "./components/CookFormPage";
import { CookingFormPage } from "./components/CookingFormPage";
import { CooksHomePage } from "./components/CooksHomePage";
import { CookPage } from "./components/CookPage";

// `cooks/new` before `cooks/:cookId`, so "new" is never read as a cook id.
export const cooksRoutes: RouteObject[] = [
  { index: true, element: <CooksHomePage /> },
  { path: "cooks/new", element: <CookingFormPage /> },
  { path: "cooks/:cookId", element: <CookPage /> },
  { path: "cooks/:cookId/edit", element: <CookFormPage /> },
];
