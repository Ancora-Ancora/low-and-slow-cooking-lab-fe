import type { RouteObject } from "react-router";
import { WelcomePage } from "./components/WelcomePage";

export const welcomeRoutes: RouteObject[] = [
  { path: "welcome", element: <WelcomePage /> },
];
