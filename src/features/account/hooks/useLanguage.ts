import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  clearLanguageChoice,
  useLanguageSwitch,
  type Language,
} from "../../../shared/i18n";
import { setLanguage } from "../api";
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
      void setLanguage(next).then((updated) => {
        client.setQueryData(ME_QUERY_KEY, updated);
      });
    },
  };
}
