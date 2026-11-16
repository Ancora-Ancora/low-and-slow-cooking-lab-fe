import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "../features/account/hooks/useMe";
import { ApiError } from "../shared/api/errors";

export function RequireUser() {
  const { data: me, error } = useMe();
  const { pathname, search } = useLocation();
  // A cached user stays valid even when a later refetch failed.
  if (me) return <Outlet context={me} />;
  if (me === null) {
    return (
      <Navigate
        to={"/welcome?next=" + encodeURIComponent(pathname + search)}
        replace
      />
    );
  }
  // A non-401 API failure reaches the route's errorElement; a network failure
  // is left to the offline handling.
  if (error instanceof ApiError) throw error;
  return null;
}
