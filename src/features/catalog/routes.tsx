import type { RouteObject } from "react-router";
import { AnimalsPage } from "./components/AnimalsPage";

export const catalogRoutes: RouteObject[] = [
  { path: "animals", element: <AnimalsPage /> },
];
