import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "../features/account/hooks/useMe";
import { ApiError, isUnreachable } from "../shared/api/errors";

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
  // A non-401 API failure reaches the route's errorElement; an unreachable
  // backend is left to the retry page of OfflineGate.
  if (error instanceof ApiError && !isUnreachable(error)) throw error;
  return null;
}
