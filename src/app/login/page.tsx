import { isSsoMode } from "@/lib/sso";
import LoginForm from "./LoginForm";
import SsoRedirect from "./SsoRedirect";

// Lu à l'exécution (AUTH_MODE dans .env), pas au build.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  return isSsoMode() ? <SsoRedirect /> : <LoginForm />;
}
