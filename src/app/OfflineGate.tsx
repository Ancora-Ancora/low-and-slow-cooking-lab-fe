import { useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ME_QUERY_KEY, useMe } from "../features/account/hooks/useMe";
import { ApiError } from "../shared/api/errors";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const isOnline = () => navigator.onLine;

/** The app's own offline page, shown instead of its content without a network. */
export function OfflineGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const online = useSyncExternalStore(subscribe, isOnline);
  const { data, error } = useMe();
  // Retry re-reads navigator.onLine, which no event announced.
  const [, setRetries] = useState(0);
  const networkFailure =
    !data && error !== null && !(error instanceof ApiError);

  if (online && !networkFailure) return children;

  function retry() {
    setRetries((n) => n + 1);
    void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
  }

  return (
    <section>
      <h2>{t("offline.title")}</h2>
      <p>{t("offline.body")}</p>
      <button type="button" onClick={retry}>
        {t("offline.retry")}
      </button>
    </section>
  );
}
