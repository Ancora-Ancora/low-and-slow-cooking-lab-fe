import { describe, expect, it } from "vitest";
import { ApiError } from "../../shared/api/errors";
import { stubFetch } from "../../test/fetch";
import { getMe } from "./api";

describe("getMe", () => {
  it("returns null on 401", async () => {
    stubFetch(
      Response.json(
        { type: "about:blank", title: "Unauthorized", status: 401 },
        { status: 401 },
      ),
    );
    await expect(getMe()).resolves.toBeNull();
  });

  it("returns the user on 200", async () => {
    stubFetch(Response.json({ display_name: "Matteo", language: "en" }));
    await expect(getMe()).resolves.toEqual({
      display_name: "Matteo",
      language: "en",
    });
  });

  it("throws ApiError on 500", async () => {
    stubFetch(
      Response.json(
        { type: "about:blank", title: "Internal Server Error", status: 500 },
        { status: 500 },
      ),
    );
    const error: unknown = await getMe().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 500 });
  });
});
