import { revalidatePath } from "next/cache";
import { bearerToken, mcpEnabled, tokenMatches } from "@/server/mcp/auth";
import { ERR, handleMessage } from "@/server/mcp/protocol";
import { SERVER_INFO, TOOLS } from "@/server/mcp/tools";

// Serveur MCP (transport Streamable HTTP, sans état) : Claude lit et modifie les candidatures avec un
// jeton porteur. Hors NextAuth : la route est exclue du middleware (src/proxy.ts) et vérifie le jeton
// ici, avant tout. Même principe que dans `taches`.

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1_000_000;
const NO_STORE = { "Cache-Control": "no-store" };

function unauthorized(): Response {
  return new Response("Unauthorized", {
    status: 401,
    headers: { ...NO_STORE, "WWW-Authenticate": 'Bearer realm="candidatures-mcp"' },
  });
}

export async function POST(request: Request): Promise<Response> {
  const expected = process.env.MCP_TOKEN_SHA256;
  if (!mcpEnabled(expected)) return new Response("MCP disabled", { status: 503, headers: NO_STORE });
  if (!tokenMatches(bearerToken(request.headers.get("authorization")), expected)) return unauthorized();

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return new Response("Payload too large", { status: 413, headers: NO_STORE });

  let message: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return new Response("Payload too large", { status: 413, headers: NO_STORE });
    message = JSON.parse(text);
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: ERR.PARSE, message: "Parse error" } }, { status: 400, headers: NO_STORE });
  }

  const response = await handleMessage(message, TOOLS, SERVER_INFO);
  // Une écriture par Claude doit apparaître dans l'interface au prochain affichage.
  if (typeof message === "object" && message !== null && (message as { method?: unknown }).method === "tools/call") {
    revalidatePath("/", "layout");
  }
  if (response === null) return new Response(null, { status: 202, headers: NO_STORE });
  return Response.json(response, { headers: NO_STORE });
}

/** Pas de flux serveur → client (aucune notification à pousser) : la spec prévoit alors 405. */
export async function GET(): Promise<Response> {
  return new Response("Method not allowed", { status: 405, headers: { ...NO_STORE, Allow: "POST" } });
}

export async function DELETE(): Promise<Response> {
  return new Response("Method not allowed", { status: 405, headers: { ...NO_STORE, Allow: "POST" } });
}
