import { describe, expect, it } from "vitest";
import { stubFetch } from "../../test/fetch";
import { listCooks } from "./api";

describe("cooks api", () => {
  it("builds the list query from the params", async () => {
    const fetchMock = stubFetch(Response.json([]));
    await listCooks({ order: "rating", q: "x" });
    const url = new URL((fetchMock.mock.calls.at(-1)![0] as Request).url);
    expect(url.pathname + url.search).toBe("/api/cooks?order=rating&q=x");
  });
});
