import { describe, expect, it } from "vitest";
import { cookFixture } from "../../test/cook";
import { moveWithinGroup, orderIds } from "./reorder";

const fav = (id: string) => cookFixture({ id, favorite: true });
const other = (id: string) => cookFixture({ id });
const ids = (cooks: { id: string }[]) => cooks.map((c) => c.id);

describe("moveWithinGroup", () => {
  const cooks = [fav("f1"), fav("f2"), other("o1"), other("o2"), other("o3")];

  it("moves a cook to an index of its own group", () => {
    expect(ids(moveWithinGroup(cooks, "o2", 0))).toEqual([
      "f1",
      "f2",
      "o2",
      "o1",
      "o3",
    ]);
    expect(ids(moveWithinGroup(cooks, "f1", 1))).toEqual([
      "f2",
      "f1",
      "o1",
      "o2",
      "o3",
    ]);
  });

  it("never crosses groups", () => {
    expect(ids(moveWithinGroup(cooks, "o1", -1))).toEqual(ids(cooks));
    expect(ids(moveWithinGroup(cooks, "f2", 2))).toEqual(ids(cooks));
    expect(ids(moveWithinGroup(cooks, "o3", 3))).toEqual(ids(cooks));
  });

  it("leaves the list as it is for an unknown id", () => {
    expect(ids(moveWithinGroup(cooks, "nope", 0))).toEqual(ids(cooks));
  });
});

describe("orderIds", () => {
  it("puts the favorites first, each group in its order", () => {
    expect(orderIds([other("o1"), fav("f1"), other("o2"), fav("f2")])).toEqual([
      "f1",
      "f2",
      "o1",
      "o2",
    ]);
  });
});
