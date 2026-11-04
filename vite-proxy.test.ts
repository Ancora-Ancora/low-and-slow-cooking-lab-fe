// @vitest-environment node
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { answerBadGateway } from "./vite-proxy.ts";

function makeResponse() {
  const req = new IncomingMessage(new Socket());
  const res = new ServerResponse(req);
  return { req, res };
}

describe("answerBadGateway", () => {
  it("answers 502 with a plain text body", () => {
    const { req, res } = makeResponse();
    const end = vi.spyOn(res, "end").mockImplementation(() => res);

    answerBadGateway(new Error("connect ECONNREFUSED"), req, res);

    expect(res.statusCode).toBe(502);
    expect(res.getHeader("Content-Type")).toBe("text/plain");
    expect(end).toHaveBeenCalledWith("Bad Gateway: backend unreachable");
  });

  it("does not write a status when headers are already sent", () => {
    const { req, res } = makeResponse();
    const end = vi.spyOn(res, "end").mockImplementation(() => res);
    vi.spyOn(res, "headersSent", "get").mockReturnValue(true);
    const before = res.statusCode;

    answerBadGateway(new Error("boom"), req, res);

    expect(res.statusCode).toBe(before);
    expect(end).not.toHaveBeenCalled();
  });

  it("destroys the socket when given a raw socket", () => {
    const { req } = makeResponse();
    const socket = new Socket();
    const destroy = vi.spyOn(socket, "destroy");

    answerBadGateway(new Error("boom"), req, socket);

    expect(destroy).toHaveBeenCalled();
  });
});
