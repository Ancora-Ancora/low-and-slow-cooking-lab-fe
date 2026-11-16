import { Navigate, Outlet, useSearchParams } from "react-router";
import { useMe } from "../features/account/hooks/useMe";
import { safeNext } from "../features/welcome/signInHref";

export function RedirectSignedIn() {
  const { data: me } = useMe();
  const [params] = useSearchParams();
  if (me) return <Navigate to={safeNext(params.get("next"))} replace />;
  return <Outlet />;
}
