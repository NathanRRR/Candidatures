import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: { signIn: "/login" },
});

export const config = {
  // api/mcp : serveur MCP, protégé par son propre jeton (voir src/app/api/mcp/route.ts) ; chemin exact seulement.
  // .well-known/oauth-protected-resource : métadonnées OAuth publiques du serveur MCP (RFC 9728).
  matcher: ["/((?!api/auth|api/mcp$|.well-known/oauth-protected-resource|login|_next/static|_next/image|favicon.ico).*)"],
};
