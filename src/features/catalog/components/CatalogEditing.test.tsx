import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../../../app/router";
import { initI18n } from "../../../shared/i18n";
import { renderWithProviders } from "../../../test/render";

const italian = { id: "italian", names: { it: "Italiano", en: "Italian" } };
const american = { id: "american", names: { it: "Americano", en: "American" } };

type Cut = ReturnType<typeof makeCut>;
function makeCut(chart: string, number: number, it: string, custom = false) {
  return {
    id: `${chart}-${number}`,
    number,
    names: { it, en: it },
    synonyms: { it: [], en: [] },
    custom,
    has_area: !custom,
    parts: [] as string[],
  };
}

/** Like the be: the highest catalog (not custom) number of the chart, plus one. */
function nextNumber(list: Cut[]) {
  return Math.max(0, ...list.filter((c) => !c.custom).map((c) => c.number)) + 1;
}

/** A tiny stateful fake of the catalog API. */
function stubApi() {
  const beefRef = { id: "beef", names: { it: "Manzo", en: "Beef" } };
  const animals: {
    id: string;
    names: { it: string; en: string };
    custom: boolean;
    charts: { id: string; style: typeof italian | null }[];
  }[] = [
    {
      ...beefRef,
      custom: false,
      charts: [
        { id: "beef-italian", style: italian },
        { id: "beef-american", style: american },
      ],
    },
    {
      id: "a1b2",
      names: { it: "Cinghiale", en: "Cinghiale" },
      custom: true,
      charts: [{ id: "a1b2-chart", style: null }],
    },
  ];
  const cuts: Record<string, Cut[]> = {
    "beef-italian": [makeCut("beef-italian", 7, "Punta di petto")],
    "beef-american": [
      makeCut("beef-american", 1, "Chuck"),
      makeCut("beef-american", 31, "Shank"),
      makeCut("beef-american", 101, "Mio americano", true),
    ],
    "a1b2-chart": [makeCut("a1b2-chart", 1, "Spalla", true)],
  };
  const chartOf: Record<string, (typeof animals)[number]> = {
    "beef-italian": animals[0],
    "beef-american": animals[0],
    "a1b2-chart": animals[1],
  };
  const styleOf: Record<string, typeof italian | null> = {
    "beef-italian": italian,
    "beef-american": american,
    "a1b2-chart": null,
  };
  const detail = (cut: Cut) => {
    const chartId = cut.id.replace(/-\d+$/, "");
    const a = chartOf[chartId];
    return {
      ...cut,
      chart: {
        id: chartId,
        animal: { id: a.id, names: a.names, custom: a.custom },
        style: styleOf[chartId],
      },
    };
  };
  const findCut = (id: string) =>
    Object.values(cuts)
      .flat()
      .find((c) => c.id === id);

  const fetchMock = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    if (path === "/api/me") {
      return Response.json({ display_name: "Matteo", language: "it" });
    }
    if (path === "/api/catalog/animals" && method === "GET") {
      return Response.json(animals);
    }
    if (path === "/api/catalog/animals" && method === "POST") {
      const { name } = (await request.json()) as { name: string };
      const created = {
        id: "new1",
        names: { it: name, en: name },
        custom: true,
        charts: [{ id: "new1-chart", style: null }],
      };
      animals.push(created);
      cuts["new1-chart"] = [];
      chartOf["new1-chart"] = created;
      styleOf["new1-chart"] = null;
      return Response.json(created, { status: 201 });
    }
    const animalId = /^\/api\/catalog\/animals\/(.+)$/.exec(path)?.[1];
    if (animalId && method === "PATCH") {
      const { name } = (await request.json()) as { name: string };
      const a = animals.find((x) => x.id === animalId)!;
      a.names = { it: name, en: name };
      return Response.json(a);
    }
    if (animalId && method === "DELETE") {
      animals.splice(
        animals.findIndex((x) => x.id === animalId),
        1,
      );
      return new Response(null, { status: 204 });
    }
    const chartCuts = /^\/api\/catalog\/charts\/(.+)\/cuts$/.exec(path)?.[1];
    if (chartCuts && method === "POST") {
      const { name } = (await request.json()) as { name: string };
      if (name === "Brisket" || name === "Punta di petto") {
        return Response.json(
          {
            title: "Conflict",
            status: 409,
            existing: { kind: "cut", id: "beef-italian-7" },
          },
          { status: 409 },
        );
      }
      const list = cuts[chartCuts];
      const created = makeCut(chartCuts, nextNumber(list), name, true);
      list.push(created);
      return Response.json(detail(created), { status: 201 });
    }
    const chart = /^\/api\/catalog\/charts\/(.+)$/.exec(path)?.[1];
    if (chart && method === "GET") {
      const a = chartOf[chart];
      return Response.json({
        id: chart,
        style: styleOf[chart],
        animal: { id: a.id, names: a.names, custom: a.custom },
        cuts: cuts[chart],
      });
    }
    const cutId = /^\/api\/catalog\/cuts\/(.+)$/.exec(path)?.[1];
    if (cutId) {
      const c = findCut(cutId);
      if (!c) return Response.json({ title: "Not Found" }, { status: 404 });
      if (method === "PATCH") {
        const { name } = (await request.json()) as { name: string };
        c.names = { it: name, en: name };
        return Response.json(detail(c));
      }
      if (method === "DELETE") {
        const list = Object.values(cuts).find((l) => l.includes(c))!;
        list.splice(list.indexOf(c), 1);
        return new Response(null, { status: 204 });
      }
      return Response.json(detail(c));
    }
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("catalog editing", () => {
  beforeEach(() => {
    initI18n("it");
    sessionStorage.clear();
    sessionStorage.setItem("lsl.catalog.style", "american");
  });

  it("adds a cut to the American chart, last, with number 32", async () => {
    stubApi();
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi taglio" }),
    );
    await userEvent.type(screen.getByLabelText("Nome"), "  Spider steak ");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    const list = await screen.findByRole("list", { name: "Tagli" });
    await vi.waitFor(() => {
      const items = within(list).getAllByRole("listitem");
      expect(items.at(-1)).toHaveTextContent("32 · Spider steak");
    });
    expect(screen.queryByLabelText("Nome")).toBeNull();
  });

  it("lets a cut added in pick mode be chosen", async () => {
    stubApi();
    const router = renderAt("/animals/beef?pick=cook");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi taglio" }),
    );
    await userEvent.type(screen.getByLabelText("Nome"), "Spider steak");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    const list = await screen.findByRole("list", { name: "Tagli" });
    await userEvent.click(
      await within(list).findByRole("link", { name: "32 · Spider steak" }),
    );
    expect(router.state.location.pathname).toBe("/cooks/new");
    expect(router.state.location.search).toBe("?cut=beef-american-32");
  });

  it("puts the focus in the name field when the form opens", async () => {
    stubApi();
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi taglio" }),
    );
    expect(screen.getByLabelText("Nome")).toHaveFocus();
  });

  it("does not submit an empty name", async () => {
    const fetchMock = stubApi();
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi taglio" }),
    );
    await userEvent.type(screen.getByLabelText("Nome"), "   ");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(fetchMock.mock.calls.some(([r]) => r.method === "POST")).toBe(false);
  });

  it("shows a link to the existing cut on a conflict", async () => {
    stubApi();
    sessionStorage.setItem("lsl.catalog.style", "italian");
    renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi taglio" }),
    );
    await userEvent.type(screen.getByLabelText("Nome"), "Brisket");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Esiste già");
    expect(screen.getByRole("link", { name: "Aprilo" })).toHaveAttribute(
      "href",
      "/cuts/beef-italian-7",
    );
  });

  it("adds an animal and opens its page", async () => {
    stubApi();
    const router = renderAt("/animals");
    await userEvent.click(
      await screen.findByRole("button", { name: "Aggiungi animale" }),
    );
    await userEvent.type(screen.getByLabelText("Nome"), "Capra");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals/new1"),
    );
    expect(
      await screen.findByRole("heading", { name: "Capra" }),
    ).toBeInTheDocument();
  });

  it("renames a custom cut in place", async () => {
    stubApi();
    const router = renderAt("/cuts/a1b2-chart-1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Rinomina" }),
    );
    const input = screen.getByLabelText("Nome");
    expect(input).toHaveValue("Spalla");
    await userEvent.clear(input);
    await userEvent.type(input, "Collo");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(
      await screen.findByRole("heading", { name: "Collo" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/cuts/a1b2-chart-1");
  });

  it("deletes a custom cut after confirming and goes to its animal", async () => {
    stubApi();
    const confirm = vi.fn(() => true);
    vi.stubGlobal("confirm", confirm);
    const router = renderAt("/cuts/a1b2-chart-1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Elimina" }),
    );
    expect(confirm).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals/a1b2"),
    );
    await screen.findByRole("heading", { name: "Cinghiale" });
    const list = await screen.findByRole("list", { name: "Tagli" });
    expect(within(list).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("shows an error and stays when a delete fails", async () => {
    const fetchMock = stubApi();
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((request: Request) =>
      request.method === "DELETE"
        ? Promise.resolve(
            Response.json({ title: "Boom", status: 500 }, { status: 500 }),
          )
        : base(request),
    );
    vi.stubGlobal("confirm", () => true);
    const router = renderAt("/cuts/a1b2-chart-1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Elimina" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Qualcosa è andato storto",
    );
    expect(router.state.location.pathname).toBe("/cuts/a1b2-chart-1");
    expect(screen.getByRole("button", { name: "Elimina" })).toBeEnabled();
  });

  it.each([
    ["/cuts/beef-american-101", "Elimina", "Usato da 2 cotture"],
    ["/animals/a1b2", "Elimina", "Usato da 2 cotture"],
  ])("keeps %s and says it is in use on a 409", async (path, name, text) => {
    const fetchMock = stubApi();
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((request: Request) =>
      request.method === "DELETE"
        ? Promise.resolve(
            Response.json(
              {
                title: "Conflict",
                status: 409,
                cooks_in_use: 2,
              },
              { status: 409 },
            ),
          )
        : base(request),
    );
    vi.stubGlobal("confirm", () => true);
    const router = renderAt(path);
    await userEvent.click(await screen.findByRole("button", { name }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(router.state.location.pathname).toBe(path);
  });

  it("disables Delete while the request is pending", async () => {
    const fetchMock = stubApi();
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((request: Request) =>
      request.method === "DELETE"
        ? new Promise<Response>(() => {})
        : base(request),
    );
    vi.stubGlobal("confirm", () => true);
    renderAt("/cuts/a1b2-chart-1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Elimina" }),
    );
    await vi.waitFor(() =>
      expect(screen.getByRole("button", { name: "Elimina" })).toBeDisabled(),
    );
  });

  it("first paints the animal page without the deleted cut", async () => {
    const fetchMock = stubApi();
    const base = fetchMock.getMockImplementation()!;
    let hold = false;
    fetchMock.mockImplementation((request: Request) =>
      hold && request.method === "GET" && request.url.includes("/charts/")
        ? new Promise<Response>(() => {})
        : base(request),
    );
    vi.stubGlobal("confirm", () => true);
    const router = renderAt("/animals/beef");
    await userEvent.click(
      await screen.findByRole("link", { name: /Mio americano/ }),
    );
    await screen.findByRole("heading", { name: "Mio americano" });
    hold = true;
    await userEvent.click(screen.getByRole("button", { name: "Elimina" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals/beef"),
    );
    const list = await screen.findByRole("list", { name: "Tagli" });
    expect(within(list).queryByText(/Mio americano/)).toBeNull();
  });

  it("keeps the cut when the confirmation is declined", async () => {
    const fetchMock = stubApi();
    vi.stubGlobal("confirm", () => false);
    renderAt("/cuts/a1b2-chart-1");
    await userEvent.click(
      await screen.findByRole("button", { name: "Elimina" }),
    );
    expect(fetchMock.mock.calls.some(([r]) => r.method === "DELETE")).toBe(
      false,
    );
  });

  it("offers neither rename nor delete on a catalog cut", async () => {
    stubApi();
    renderAt("/cuts/beef-italian-7");
    await screen.findByRole("heading", { name: "Punta di petto" });
    expect(screen.queryByRole("button", { name: "Rinomina" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Elimina" })).toBeNull();
  });

  it("renames and deletes a custom animal, not a catalog one", async () => {
    stubApi();
    vi.stubGlobal("confirm", () => true);
    const router = renderAt("/animals/beef");
    await screen.findByRole("heading", { name: "Manzo" });
    expect(screen.queryByRole("button", { name: "Rinomina" })).toBeNull();
    await router.navigate("/animals/a1b2");
    await screen.findByRole("heading", { name: "Cinghiale" });
    await userEvent.click(screen.getByRole("button", { name: "Rinomina" }));
    const input = screen.getByLabelText("Nome");
    await userEvent.clear(input);
    await userEvent.type(input, "Daino");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    await screen.findByRole("heading", { name: "Daino" });
    await userEvent.click(screen.getByRole("button", { name: "Elimina" }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe("/animals"),
    );
  });

  describe("leaving a cut for its animal", () => {
    beforeEach(() => sessionStorage.clear());

    it("opens the cut's style on the animal link", async () => {
      stubApi();
      const router = renderAt("/cuts/beef-american-1");
      await screen.findByRole("heading", { name: "Chuck" });
      await userEvent.click(screen.getByRole("link", { name: "Manzo" }));
      expect(router.state.location.pathname).toBe("/animals/beef");
      expect(
        await screen.findByRole("radio", { name: "Americano" }),
      ).toBeChecked();
      const list = await screen.findByRole("list", { name: "Tagli" });
      expect(await within(list).findByText(/Chuck/)).toBeInTheDocument();
    });

    it("opens the cut's style after a delete", async () => {
      stubApi();
      vi.stubGlobal("confirm", () => true);
      const router = renderAt("/cuts/beef-american-101");
      await userEvent.click(
        await screen.findByRole("button", { name: "Elimina" }),
      );
      await vi.waitFor(() =>
        expect(router.state.location.pathname).toBe("/animals/beef"),
      );
      expect(
        await screen.findByRole("radio", { name: "Americano" }),
      ).toBeChecked();
    });
  });
});
