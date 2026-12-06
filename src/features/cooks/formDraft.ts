import { useState } from "react";
import type { Units } from "../../shared/units/units";

/** The cook form's inputs, as the strings they hold. */
export type Values = {
  name: string;
  method: string;
  cooking_temperature_c: string;
  core_temperature_c: string;
  weight_kg: string;
  hours: string;
  minutes: string;
  notes: string;
  last_cooked: string;
};

/**
 * What the form held when the user left it for the cut picker: the inputs,
 * the rating, the cut shown and the units the inputs are written in.
 */
export type FormDraft = {
  values: Values;
  rating: number | null;
  cutId: string;
  units: Units;
  /** The cook the cooking form started from, so its changed marks survive. */
  from?: string;
};

/** The draft of the new-cook form, or of one cook's edit form. */
export function draftKey(cookId?: string): string {
  return `lsl.cooks.draft.${cookId ?? "new"}`;
}

/** Keeps the draft for this tab; storage may be blocked, then it is lost. */
export function saveDraft(key: string, draft: FormDraft): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // The form then starts from its saved values after the pick.
  }
}

/**
 * The draft, or null when there is none, it is unreadable or storage is
 * blocked. Reading leaves it in place: React StrictMode mounts the form twice.
 */
export function readDraft(key: string): FormDraft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === null) return null;
    const draft: unknown = JSON.parse(raw);
    if (typeof draft !== "object" || draft === null) return null;
    return draft as FormDraft;
  } catch {
    return null;
  }
}

/** Forgets the draft: a save, "New cook" and "Edit" start from saved values. */
export function dropDraft(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Nothing to forget.
  }
}

/** The draft kept for this form, unless it is in other units than today's. */
export function useDraft(cookId: string | undefined, units: Units) {
  const [draft] = useState(() => readDraft(draftKey(cookId)));
  return draft?.units === units ? draft : null;
}
