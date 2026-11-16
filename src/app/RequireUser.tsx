import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "../features/account/hooks/useMe";

export function RequireUser() {
  const { data: me, isPending, isError } = useMe();
  const { pathname, search } = useLocation();
  if (isPending || isError) return null;
  if (me === null) {
    return (
      <Navigate
        to={"/welcome?next=" + encodeURIComponent(pathname + search)}
        replace
      />
    );
  }
  return <Outlet context={me} />;
}
