import { describe, expect, it } from "vitest";
import { stubFetch } from "../../test/fetch";
import { deleteSession, listCooks, recordCooking, updateCook } from "./api";

function lastRequest(fetchMock: ReturnType<typeof stubFetch>): Request {
  return fetchMock.mock.calls.at(-1)![0] as Request;
}

describe("cooks api", () => {
  it("builds the list query from the params", async () => {
    const fetchMock = stubFetch(Response.json([]));
    await listCooks({ order: "rating", q: "x" });
    const url = new URL(lastRequest(fetchMock).url);
    expect(url.pathname + url.search).toBe("/api/cooks?order=rating&q=x");
  });

  it("records a cooking with POST /api/cooks/cookings", async () => {
    const fetchMock = stubFetch(
      Response.json({ cook: {}, session: {}, new_cook: true }, { status: 201 }),
    );
    const recorded = await recordCooking({
      cut_id: "beef-italian-7",
      method: "Smoked",
      cooking_temperature_c: 110,
      core_temperature_c: 93,
      cooking_time_min: 600,
      day: "2026-11-15",
    });
    const request = lastRequest(fetchMock);
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/cooks/cookings");
    expect(recorded.new_cook).toBe(true);
  });

  it("sends merge: false unless the update says otherwise", async () => {
    let fetchMock = stubFetch(Response.json({}));
    await updateCook("c1", { favorite: true });
    expect(await lastRequest(fetchMock).json()).toEqual({
      favorite: true,
      merge: false,
    });
    fetchMock = stubFetch(Response.json({}));
    await updateCook("c1", { method: "Grilled", merge: true });
    expect(await lastRequest(fetchMock).json()).toEqual({
      method: "Grilled",
      merge: true,
    });
  });

  it("returns cook_deleted from deleting a session", async () => {
    const fetchMock = stubFetch(Response.json({ cook_deleted: true }));
    const result = await deleteSession("c1", "s1");
    const request = lastRequest(fetchMock);
    expect(request.method).toBe("DELETE");
    expect(new URL(request.url).pathname).toBe("/api/cooks/c1/sessions/s1");
    expect(result.cook_deleted).toBe(true);
  });
});
