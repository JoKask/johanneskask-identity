import { handleMcp } from "./mcp";
import { runTool, searchInput } from "./service";
export interface Env { PUBLIC_RATE_LIMITER: { limit(input: { key: string }): Promise<{ success: boolean }> } }
const MAX_BODY = 32768;
const ALLOWED_ORIGINS = new Set(["https://johanneskask.com", "https://www.johanneskask.com", "http://localhost:6274"]);
function json(value: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}
class InputError extends Error { constructor(readonly status: number) { super("Invalid request"); } }
async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new InputError(415);
  const declared = Number(request.headers.get("content-length"));
  if (declared > MAX_BODY) throw new InputError(413);
  const reader = request.body?.getReader();
  if (!reader) throw new InputError(400);
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BODY) { await reader.cancel(); throw new InputError(413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { throw new InputError(400); }
}
function headers(response: Response, origin: string | null): Response {
  const copy = new Headers(response.headers);
  copy.set("Cache-Control", "no-store"); copy.set("X-Content-Type-Options", "nosniff");
  copy.set("Referrer-Policy", "no-referrer"); copy.set("Vary", "Origin");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    copy.set("Access-Control-Allow-Origin", origin);
    copy.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    copy.set("Access-Control-Allow-Headers", "Content-Type, Accept, MCP-Protocol-Version");
    copy.set("Access-Control-Expose-Headers", "MCP-Protocol-Version");
  }
  return new Response(response.body, { status: response.status, headers: copy });
}
export async function handleRequest(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const allowedHost = url.hostname === "mcp.johanneskask.com" || /^johanneskask-mcp\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname) || url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (!allowedHost || (origin && !ALLOWED_ORIGINS.has(origin))) return headers(json({ error: "Forbidden origin or host" }, 403), null);
  let response: Response;
  try {
    if (request.method === "OPTIONS") return headers(new Response(null, { status: 204 }), origin);
    // Hash the platform-provided IP for the edge binding. Never log it or persist request bodies.
    // Unknown local callers share one bucket; X-Forwarded-For is deliberately ignored.
    const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
    const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    if (!env.PUBLIC_RATE_LIMITER) throw new Error("Missing rate limit binding");
    if (!(await env.PUBLIC_RATE_LIMITER.limit({ key })).success)
      return headers(json({ error: "Too many requests" }, 429, { "Retry-After": "60" }), origin);
    if (url.pathname === "/health") {
      response = request.method === "GET" ? json({ status: "ok", service: "johanneskask-identity", version: "1.0.0" }) : json({ error: "Method not allowed" }, 405, { Allow: "GET" });
    } else if (url.pathname === "/api/v1/profile") {
      response = request.method === "GET" ? json(runTool("get_profile_overview", { detailLevel: "full" })) : json({ error: "Method not allowed" }, 405, { Allow: "GET" });
    } else if (url.pathname === "/api/v1/search") {
      if (request.method !== "GET") response = json({ error: "Method not allowed" }, 405, { Allow: "GET" });
      else {
        if ([...url.searchParams.keys()].some(key => key !== "q") || url.searchParams.getAll("q").length !== 1) throw new InputError(400);
        const input = searchInput.parse({ query: url.searchParams.get("q") });
        response = json(runTool("search_profile", input));
      }
    } else if (url.pathname === "/api/v1/match") {
      response = request.method === "POST" ? json(runTool("match_opportunity", await readJson(request))) : json({ error: "Method not allowed" }, 405, { Allow: "POST" });
    } else if (url.pathname === "/mcp") {
      // Stateless JSON Streamable HTTP has no unsolicited SSE stream or session to delete.
      response = request.method === "POST" ? await handleMcp(request, await readJson(request)) : json({ error: "Method not allowed; stateless server has no SSE stream or sessions" }, 405, { Allow: "POST" });
    } else response = json({ error: "Not found" }, 404);
  } catch (error) {
    const status = error instanceof InputError ? error.status : error instanceof Error && error.name === "ZodError" ? 400 : 503;
    response = json({ error: status === 503 ? "Service unavailable" : "Invalid request", maxTextLength: 1500, maxBodyBytes: MAX_BODY }, status);
  }
  return headers(response, origin);
}
export default { fetch: handleRequest };
