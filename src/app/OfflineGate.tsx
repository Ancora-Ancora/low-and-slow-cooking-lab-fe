import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ME_QUERY_KEY, useMe } from "../features/account/hooks/useMe";
import { isUnreachable } from "../shared/api/errors";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOnline = () => navigator.onLine;

/**
 * The app's own retry page, shown instead of its content when the device is
 * offline or the backend cannot be reached.
 */
export function OfflineGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const online = useSyncExternalStore(subscribe, isOnline);
  const { data, error, isFetching } = useMe();
  // Retry re-reads navigator.onLine, which no event announced.
  const [, setRetries] = useState(0);
  // A refetch of a query that never had data drops its error, so the page
  // stays up through Retry's own request instead of blinking out.
  const [retrying, setRetrying] = useState(false);
  const unreachable = !data && (retrying || isUnreachable(error));

  if (online && !unreachable) return children;

  function retry() {
    setRetries((n) => n + 1);
    setRetrying(true);
    void queryClient
      .invalidateQueries({ queryKey: ME_QUERY_KEY })
      .finally(() => setRetrying(false));
  }

  const prefix = online ? "offline.unreachable" : "offline";

  return (
    <section>
      <h2>{t(`${prefix}.title`)}</h2>
      <p>{t(`${prefix}.body`)}</p>
      <button type="button" onClick={retry} disabled={retrying || isFetching}>
        {t("offline.retry")}
      </button>
    </section>
  );
}
