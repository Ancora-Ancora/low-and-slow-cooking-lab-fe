import type { RouteObject } from "react-router";
import { StatusPage } from "./components/StatusPage";

export const healthRoutes: RouteObject[] = [
  { index: true, element: <StatusPage /> },
];
