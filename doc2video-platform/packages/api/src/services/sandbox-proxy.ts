import http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";

/** Map browser preview URL (after Express strip) to Vite dev-server path. */
export function buildSandboxTargetPath(
  reqUrl: string | undefined,
  previewPrefix: string,
): string {
  const url = new URL(reqUrl ?? "/", "http://sandbox.local");
  url.searchParams.delete("token");
  const search = url.searchParams.toString();

  const prefix = previewPrefix.endsWith("/")
    ? previewPrefix.slice(0, -1)
    : previewPrefix;
  const suffix = url.pathname === "/" ? "/" : url.pathname;
  const path = `${prefix}${suffix}`;

  return `${path}${search ? `?${search}` : ""}`;
}

function stripHopHeaders(headers: http.IncomingHttpHeaders): http.OutgoingHttpHeaders {
  const out: http.OutgoingHttpHeaders = { ...headers };
  delete out["x-frame-options"];
  delete out["content-security-policy"];
  delete out["content-security-policy-report-only"];
  return out;
}

export function proxyToSandbox(
  req: IncomingMessage,
  res: ServerResponse,
  targetPort: number,
  previewPrefix: string,
): void {
  const targetPath = buildSandboxTargetPath(req.url, previewPrefix);

  const proxyReq = http.request(
    {
      hostname: "127.0.0.1",
      port: targetPort,
      path: targetPath,
      method: req.method,
      headers: {
        ...req.headers,
        host: `127.0.0.1:${targetPort}`,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, stripHopHeaders(proxyRes.headers));
      proxyRes.pipe(res);
    },
  );

  proxyReq.on("error", () => {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Sandbox unreachable" }));
      return;
    }
    res.end();
  });

  req.pipe(proxyReq);
}
