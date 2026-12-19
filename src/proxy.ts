import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: { signIn: "/login" },
});

export const config = {
  // api/mcp : serveur MCP, protégé par son propre jeton (voir src/app/api/mcp/route.ts) ; chemin exact seulement.
  matcher: ["/((?!api/auth|api/mcp$|login|_next/static|_next/image|favicon.ico).*)"],
};
