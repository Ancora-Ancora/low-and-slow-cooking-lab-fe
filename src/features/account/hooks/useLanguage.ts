import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  clearLanguageChoice,
  useLanguageSwitch,
  type Language,
} from "../../../shared/i18n";
import { setLanguage, type Me } from "../api";
import { ME_QUERY_KEY, useMe } from "./useMe";

/**
 * The language shown: the one saved on the signed-in user wins (and ends the
 * welcome choice); a change is applied at once and, when signed in, saved.
 */
export function useLanguage(): {
  language: Language;
  change: (next: Language) => void;
} {
  const { language, switchTo } = useLanguageSwitch();
  const { data: me } = useMe();
  const client = useQueryClient();
  const switchRef = useRef(switchTo);
  useEffect(() => {
    switchRef.current = switchTo;
  });
  const saved = me?.language ?? null;
  const save = useMutation({
    mutationFn: setLanguage,
    onSuccess: (updated) => {
      client.setQueryData(ME_QUERY_KEY, updated);
    },
    // The save failed: re-read the saved language and show it again.
    onError: async () => {
      await client.invalidateQueries({ queryKey: ME_QUERY_KEY });
      const current = client.getQueryData<Me | null>(ME_QUERY_KEY);
      if (current?.language) switchRef.current(current.language);
    },
  });

  useEffect(() => {
    if (!saved) return;
    switchRef.current(saved);
    clearLanguageChoice();
  }, [saved]);

  return {
    language,
    change(next) {
      switchTo(next);
      if (!me) return;
      save.mutate(next);
    },
  };
}
