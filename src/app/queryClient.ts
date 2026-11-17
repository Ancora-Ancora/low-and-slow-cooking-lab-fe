import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ME_QUERY_KEY } from "../features/account/hooks/useMe";
import { ApiError } from "../shared/api/errors";

export function createQueryClient(): QueryClient {
  // A 401 anywhere means the session is gone: the guard then shows the welcome page.
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) {
      client.setQueryData(ME_QUERY_KEY, null);
    }
  };
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });
  return client;
}
