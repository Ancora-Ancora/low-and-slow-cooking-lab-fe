import { Navigate, useParams } from "react-router";
import { useCook } from "../hooks/useCooks";

/**
 * The old address of a cook, `/cooks/<id>`: it now lives on its cut's page,
 * with the cook open. An unknown cook fails through `useCook` to the route
 * error page.
 */
export function CookRedirect() {
  const { cookId = "" } = useParams();
  const { data } = useCook(cookId);
  if (!data) return null;
  return (
    <Navigate
      replace
      to={`/cuts/${encodeURIComponent(data.cut.id)}?cook=${data.number}`}
    />
  );
}
