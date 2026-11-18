import type { RouteObject } from "react-router";
import { AnimalsPage } from "./components/AnimalsPage";
import { AnimalPage } from "./components/AnimalPage";
import { CutPage } from "./components/CutPage";

export const catalogRoutes: RouteObject[] = [
  { path: "animals", element: <AnimalsPage /> },
  { path: "animals/:animalId", element: <AnimalPage /> },
  { path: "cuts/:cutId", element: <CutPage /> },
];
