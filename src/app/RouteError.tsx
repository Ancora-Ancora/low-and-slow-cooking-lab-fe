import { Link, useRouteError } from "react-router";
import { ApiError } from "../shared/api/errors";

export function RouteError() {
  const error = useRouteError();
  return (
    <>
      <h2>Something went wrong</h2>
      {error instanceof ApiError && (
        <p>{[error.status, error.title].filter(Boolean).join(" ")}</p>
      )}
      <Link to="/">Back to the status page</Link>
    </>
  );
}
