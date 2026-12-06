import { describe, expect, it, vi } from "vitest";
import { api } from "./client";
import { ApiError, isUnreachable, toApiError, unwrap } from "./errors";

describe("toApiError", () => {
  it("fills the Problem Details fields from a Problem Details body", () => {
    const response = new Response(null, { status: 404 });
    const error = toApiError(response, {
      type: "about:blank",
      title: "Not Found",
      status: 404,
      detail: "Recipe 42 not found",
      errors: [
        { loc: ["body", "name"], msg: "Field required", type: "missing" },
      ],
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(404);
    expect(error.title).toBe("Not Found");
    expect(error.detail).toBe("Recipe 42 not found");
    expect(error.errors).toEqual([
      { loc: ["body", "name"], msg: "Field required", type: "missing" },
    ]);
    expect(error.message).toBe("Not Found");
  });

  it("reads the same cook of a 409 from same_cook_id and same_cook_number", () => {
    const error = toApiError(new Response(null, { status: 409 }), {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      same_cook_id: "c9",
      same_cook_number: 4,
    });

    expect(error.sameCook).toEqual({ id: "c9", number: 4 });
  });

  it("has no sameCook when the body names none", () => {
    const error = toApiError(new Response(null, { status: 409 }), {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      same_cook_id: null,
      same_cook_number: null,
    });

    expect(error.sameCook).toBeUndefined();
  });

  it("leaves detail and errors undefined when the body sends them as null", () => {
    const error = toApiError(new Response(null, { status: 409 }), {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      detail: null,
      errors: null,
    });

    expect(error.title).toBe("Conflict");
    expect(error.detail).toBeUndefined();
    expect(error.errors).toBeUndefined();
  });

  it("fills existing from a 409 body that carries it", () => {
    const error = toApiError(new Response(null, { status: 409 }), {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      existing: { kind: "cut", id: "brisket" },
    });

    expect(error.existing).toEqual({ kind: "cut", id: "brisket" });
  });

  it("leaves existing undefined when the body has none", () => {
    const error = toApiError(new Response(null, { status: 409 }), {
      type: "about:blank",
      title: "Conflict",
      status: 409,
    });

    expect(error.existing).toBeUndefined();
  });

  it.each(["boom", { detail: "x" }, null])(
    "keeps only the status for a non-Problem-Details body %j",
    (body) => {
      const error = toApiError(new Response(null, { status: 500 }), body);

      expect(error.status).toBe(500);
      expect(error.title).toBeUndefined();
      expect(error.detail).toBeUndefined();
      expect(error.errors).toBeUndefined();
      expect(error.message).toBe("HTTP 500");
    },
  );
});

describe("unwrap", () => {
  it("returns data for a successful response", () => {
    const result = {
      data: { status: "ok" },
      response: new Response(null, { status: 200 }),
    };

    expect(unwrap(result)).toEqual({ status: "ok" });
  });

  it("throws ApiError for a failed response", () => {
    const result = {
      error: { type: "about:blank", title: "Not Found", status: 404 },
      response: new Response(null, { status: 404 }),
    };

    expect(() => unwrap(result)).toThrow(ApiError);
    expect(() => unwrap(result)).toThrow(
      expect.objectContaining({ status: 404, title: "Not Found" }),
    );
  });

  it("lets a network failure reject with the original TypeError", async () => {
    const failure = new TypeError("Failed to fetch");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(failure));

    const promise = api.GET("/api/health").then(unwrap);

    await expect(promise).rejects.toBe(failure);
    await expect(promise).rejects.not.toBeInstanceOf(ApiError);
  });
});

describe("isUnreachable", () => {
  it("is true for a network failure", () => {
    expect(isUnreachable(new TypeError("Failed to fetch"))).toBe(true);
  });

  it.each([502, 503, 504])("is true for an ApiError %i", (status) => {
    expect(isUnreachable(new ApiError(status))).toBe(true);
  });

  it.each([500, 404, 401])("is false for an ApiError %i", (status) => {
    expect(isUnreachable(new ApiError(status))).toBe(false);
  });

  it("is false for null and undefined", () => {
    expect(isUnreachable(null)).toBe(false);
    expect(isUnreachable(undefined)).toBe(false);
  });
});
