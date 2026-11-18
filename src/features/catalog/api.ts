import { api } from "../../shared/api/client";
import { unwrap } from "../../shared/api/errors";
import type { components } from "../../shared/api/schema";

type Schemas = components["schemas"];
export type Animal = Schemas["Animal"];
export type AnimalRef = Schemas["AnimalRef"];
export type Chart = Schemas["Chart"];
export type ChartRef = Schemas["ChartRef"];
export type Cut = Schemas["Cut"];
export type CutDetail = Schemas["CutDetail"];
export type Names = Schemas["Names"];
export type SearchResult = Schemas["SearchResult"];
export type Style = Schemas["Style"];

export async function listAnimals(): Promise<Animal[]> {
  return unwrap(await api.GET("/api/catalog/animals"));
}

export async function getChart(id: string): Promise<Chart> {
  return unwrap(
    await api.GET("/api/catalog/charts/{chart_id}", {
      params: { path: { chart_id: id } },
    }),
  );
}

export async function getCut(id: string): Promise<CutDetail> {
  return unwrap(
    await api.GET("/api/catalog/cuts/{cut_id}", {
      params: { path: { cut_id: id } },
    }),
  );
}

export async function searchCatalog(q: string): Promise<SearchResult> {
  return unwrap(
    await api.GET("/api/catalog/search", { params: { query: { q } } }),
  );
}

export async function addAnimal(name: string): Promise<Animal> {
  return unwrap(await api.POST("/api/catalog/animals", { body: { name } }));
}

export async function addCut(
  chartId: string,
  name: string,
): Promise<CutDetail> {
  return unwrap(
    await api.POST("/api/catalog/charts/{chart_id}/cuts", {
      params: { path: { chart_id: chartId } },
      body: { name },
    }),
  );
}

export async function renameAnimal(id: string, name: string): Promise<Animal> {
  return unwrap(
    await api.PATCH("/api/catalog/animals/{animal_id}", {
      params: { path: { animal_id: id } },
      body: { name },
    }),
  );
}

export async function renameCut(id: string, name: string): Promise<CutDetail> {
  return unwrap(
    await api.PATCH("/api/catalog/cuts/{cut_id}", {
      params: { path: { cut_id: id } },
      body: { name },
    }),
  );
}

export async function deleteAnimal(id: string): Promise<void> {
  unwrap(
    await api.DELETE("/api/catalog/animals/{animal_id}", {
      params: { path: { animal_id: id } },
    }),
  );
}

export async function deleteCut(id: string): Promise<void> {
  unwrap(
    await api.DELETE("/api/catalog/cuts/{cut_id}", {
      params: { path: { cut_id: id } },
    }),
  );
}
