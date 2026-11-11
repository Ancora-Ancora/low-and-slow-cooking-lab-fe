import { Outlet } from "react-router";

export function RootLayout() {
  return (
    <>
      <h1>Low &amp; Slow Cooking Lab</h1>
      <Outlet />
    </>
  );
}
