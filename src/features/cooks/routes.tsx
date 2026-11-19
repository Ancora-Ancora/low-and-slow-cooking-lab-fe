import type { RouteObject } from "react-router";
import { CookPage } from "./components/CookPage";

export const cooksRoutes: RouteObject[] = [
  { path: "cooks/:cookId", element: <CookPage /> },
];
