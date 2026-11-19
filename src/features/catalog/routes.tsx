import type { RouteObject } from "react-router";
import { AnimalsPage } from "./components/AnimalsPage";
import { AnimalPage } from "./components/AnimalPage";
import { CutPage, type CutPageExtra } from "./components/CutPage";

export type CatalogRoutesOptions = { cutPageExtra?: CutPageExtra };

export function catalogRoutes(
  options: CatalogRoutesOptions = {},
): RouteObject[] {
  return [
    { path: "animals", element: <AnimalsPage /> },
    { path: "animals/:animalId", element: <AnimalPage /> },
    { path: "cuts/:cutId", element: <CutPage extra={options.cutPageExtra} /> },
  ];
}
