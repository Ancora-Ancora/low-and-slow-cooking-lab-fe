import { parseLocalDay } from "./localDay";

/**
 * A session's day as day, month, year ("2 Jul 2026", "2 lug 2026"): the one
 * format of every session day. English is written with `en-GB`, since plain
 * `en` puts the month first.
 */
export function formatSessionDay(iso: string, language: string): string {
  const locale = language === "en" ? "en-GB" : language;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
    parseLocalDay(iso),
  );
}
