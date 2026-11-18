import { describe, expect, it } from "vitest";
import { ApiError } from "../../shared/api/errors";
import { stubFetch } from "../../test/fetch";
import {
  addAnimal,
  addCut,
  deleteAnimal,
  deleteCut,
  getChart,
  getCut,
  listAnimals,
  renameAnimal,
  renameCut,
  searchCatalog,
} from "./api";

function lastRequest(fetchMock: ReturnType<typeof stubFetch>): Request {
  return fetchMock.mock.calls.at(-1)![0] as Request;
}

async function expectCall(
  call: () => Promise<unknown>,
  response: Response,
  method: string,
  path: string,
  body?: unknown,
) {
  const fetchMock = stubFetch(response);
  await call();
  const request = lastRequest(fetchMock);
  const url = new URL(request.url);
  expect(request.method).toBe(method);
  expect(url.pathname + url.search).toBe(path);
  if (body !== undefined) expect(await request.json()).toEqual(body);
}

describe("catalog api", () => {
  it("lists the animals", async () => {
    stubFetch(Response.json([{ id: "beef" }]));
    await expect(listAnimals()).resolves.toEqual([{ id: "beef" }]);
  });

  it("calls each endpoint with its method and path", async () => {
    await expectCall(
      () => getChart("beef-italian"),
      Response.json({}),
      "GET",
      "/api/catalog/charts/beef-italian",
    );
    await expectCall(
      () => getCut("beef-italian-7"),
      Response.json({}),
      "GET",
      "/api/catalog/cuts/beef-italian-7",
    );
    await expectCall(
      () => searchCatalog("petto"),
      Response.json({}),
      "GET",
      "/api/catalog/search?q=petto",
    );
    await expectCall(
      () => addAnimal("Cinghiale"),
      Response.json({}, { status: 201 }),
      "POST",
      "/api/catalog/animals",
      { name: "Cinghiale" },
    );
    await expectCall(
      () => addCut("beef-italian", "Tomahawk"),
      Response.json({}, { status: 201 }),
      "POST",
      "/api/catalog/charts/beef-italian/cuts",
      { name: "Tomahawk" },
    );
    await expectCall(
      () => renameAnimal("a1", "Cervo"),
      Response.json({}),
      "PATCH",
      "/api/catalog/animals/a1",
      { name: "Cervo" },
    );
    await expectCall(
      () => renameCut("c1", "Picanha"),
      Response.json({}),
      "PATCH",
      "/api/catalog/cuts/c1",
      { name: "Picanha" },
    );
    await expectCall(
      () => deleteAnimal("a1"),
      new Response(null, { status: 204 }),
      "DELETE",
      "/api/catalog/animals/a1",
    );
    await expectCall(
      () => deleteCut("c1"),
      new Response(null, { status: 204 }),
      "DELETE",
      "/api/catalog/cuts/c1",
    );
  });

  it("throws ApiError with existing on a 409", async () => {
    stubFetch(
      Response.json(
        {
          type: "about:blank",
          title: "Conflict",
          status: 409,
          existing: { kind: "animal", id: "beef" },
        },
        { status: 409 },
      ),
    );
    const error = await addAnimal("Manzo").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).existing).toEqual({
      kind: "animal",
      id: "beef",
    });
  });
});
