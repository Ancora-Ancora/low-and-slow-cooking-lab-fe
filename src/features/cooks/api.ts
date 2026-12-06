import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/errors";
import type { components } from "../../shared/api/schema";

type Schemas = components["schemas"];
export type Cook = Schemas["Cook"];
export type CookDetail = Schemas["CookDetail"];
export type CookingSession = Schemas["CookingSession"];
export type CookingCreate = Schemas["CookingCreate"];
export type Recorded = Schemas["Recorded"];
/** `merge` is optional here: `updateCook` sends `false` when it is left out. */
export type CookUpdate = Omit<Schemas["CookUpdate"], "merge"> & {
  merge?: boolean;
};
export type SessionUpdate = Schemas["SessionUpdate"];
export type SessionDeleted = Schemas["SessionDeleted"];
export type CookFacets = Schemas["CookFacets"];
export type CutDetail = Schemas["CutDetail"];
export type CookListOrder = "custom" | "last_cooked" | "rating";

export type CookListParams = {
  order?: CookListOrder;
  q?: string;
  animal?: string;
  method?: string;
  cut?: string;
};

export async function listCooks(params: CookListParams = {}): Promise<Cook[]> {
  return unwrap(await api.GET("/api/cooks", { params: { query: params } }));
}

export async function getCook(id: string): Promise<CookDetail> {
  return unwrap(
    await api.GET("/api/cooks/{cook_id}", {
      params: { path: { cook_id: id } },
    }),
  );
}

/** One cooking: the be finds or creates the cook it belongs to. */
export async function recordCooking(body: CookingCreate): Promise<Recorded> {
  return unwrap(await api.POST("/api/cooks/cookings", { body }));
}

export async function updateCook(id: string, body: CookUpdate): Promise<Cook> {
  return unwrap(
    await api.PATCH("/api/cooks/{cook_id}", {
      params: { path: { cook_id: id } },
      body: { merge: false, ...body },
    }),
  );
}

export async function deleteCook(id: string): Promise<void> {
  unwrap(
    await api.DELETE("/api/cooks/{cook_id}", {
      params: { path: { cook_id: id } },
    }),
  );
}

export async function updateSession(
  cookId: string,
  sessionId: string,
  body: SessionUpdate,
): Promise<CookingSession> {
  return unwrap(
    await api.PATCH("/api/cooks/{cook_id}/sessions/{session_id}", {
      params: { path: { cook_id: cookId, session_id: sessionId } },
      body,
    }),
  );
}

export async function deleteSession(
  cookId: string,
  sessionId: string,
): Promise<SessionDeleted> {
  return unwrap(
    await api.DELETE("/api/cooks/{cook_id}/sessions/{session_id}", {
      params: { path: { cook_id: cookId, session_id: sessionId } },
    }),
  );
}

export async function setCookOrder(ids: string[]): Promise<void> {
  unwrap(await api.PUT("/api/cooks/order", { body: { ids } }));
}

export async function getCookFacets(): Promise<CookFacets> {
  return unwrap(await api.GET("/api/cooks/facets"));
}

/** A cut of the catalog, for the cook form (a feature does not import another's api). */
export async function getCutForCook(id: string): Promise<CutDetail> {
  return unwrap(
    await api.GET("/api/catalog/cuts/{cut_id}", {
      params: { path: { cut_id: id } },
    }),
  );
}
