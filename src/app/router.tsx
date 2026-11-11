import type { RouteObject } from "react-router";
import { healthRoutes } from "../features/health/routes";
import { NotFound } from "./NotFound";
import { RootLayout } from "./RootLayout";
import { RouteError } from "./RouteError";

export function appRoutes(pages: RouteObject[]): RouteObject[] {
  return [
    {
      element: <RootLayout />,
      children: [
        {
          errorElement: <RouteError />,
          children: [...pages, { path: "*", element: <NotFound /> }],
        },
      ],
    },
  ];
}

export const routes = appRoutes(healthRoutes);
