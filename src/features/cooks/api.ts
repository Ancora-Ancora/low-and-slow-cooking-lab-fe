import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/errors";
import type { components } from "../../shared/api/schema";

type Schemas = components["schemas"];
export type Cook = Schemas["Cook"];
export type CookCreate = Schemas["CookCreate"];
export type CookUpdate = Schemas["CookUpdate"];
export type CookedAgain = Schemas["CookedAgain"];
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

export async function getCook(id: string): Promise<Cook> {
  return unwrap(
    await api.GET("/api/cooks/{cook_id}", {
      params: { path: { cook_id: id } },
    }),
  );
}

export async function createCook(body: CookCreate): Promise<Cook> {
  return unwrap(await api.POST("/api/cooks", { body }));
}

export async function updateCook(id: string, body: CookUpdate): Promise<Cook> {
  return unwrap(
    await api.PATCH("/api/cooks/{cook_id}", {
      params: { path: { cook_id: id } },
      body,
    }),
  );
}

export async function cookedAgain(
  id: string,
  body: CookedAgain,
): Promise<Cook> {
  return unwrap(
    await api.POST("/api/cooks/{cook_id}/cooked-again", {
      params: { path: { cook_id: id } },
      body,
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
