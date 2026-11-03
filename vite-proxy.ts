import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";

/**
 * Proxy error handler: answers 502 when the backend cannot be reached,
 * so the browser sees a gateway error instead of a Vite 500.
 */
export function answerBadGateway(
  _err: Error,
  _req: IncomingMessage,
  res: ServerResponse | Socket,
): void {
  if ("writeHead" in res) {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "text/plain");
      res.end("Bad Gateway: backend unreachable");
    }
    return;
  }
  res.destroy();
}
