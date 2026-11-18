import type { RouteObject } from "react-router";
import { AnimalsPage } from "./components/AnimalsPage";
import { AnimalPage } from "./components/AnimalPage";

export const catalogRoutes: RouteObject[] = [
  { path: "animals", element: <AnimalsPage /> },
  { path: "animals/:animalId", element: <AnimalPage /> },
];
