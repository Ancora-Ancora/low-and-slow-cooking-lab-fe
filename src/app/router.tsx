import type { RouteObject } from "react-router";
import { catalogRoutes } from "../features/catalog/routes";
import { cooksRoutes } from "../features/cooks/routes";
import { healthRoutes } from "../features/health/routes";
import { homeRoutes } from "../features/home/routes";
import { welcomeRoutes } from "../features/welcome/routes";
import { NotFound } from "./NotFound";
import { RedirectSignedIn } from "./RedirectSignedIn";
import { RequireUser } from "./RequireUser";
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

export const routes = appRoutes([
  {
    element: <RequireUser />,
    children: [...homeRoutes, ...catalogRoutes, ...cooksRoutes],
  },
  { element: <RedirectSignedIn />, children: welcomeRoutes },
  ...healthRoutes,
]);
