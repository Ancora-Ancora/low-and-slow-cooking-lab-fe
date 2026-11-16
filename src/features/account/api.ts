import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/errors";
import type { components } from "../../shared/api/schema";
import type { Language } from "../../shared/i18n";

export type Me = components["schemas"]["Me"];

export async function getMe(): Promise<Me | null> {
  const result = await api.GET("/api/me");
  if (result.response.status === 401) return null;
  return unwrap(result);
}

export async function setLanguage(language: Language): Promise<Me> {
  return unwrap(await api.PATCH("/api/me", { body: { language } }));
}

export async function logout(): Promise<{ redirect_to: string }> {
  return unwrap(await api.POST("/api/auth/logout"));
}
