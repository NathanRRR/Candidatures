"use client";

import { useEffect } from "react";
import { signIn } from "next-auth/react";
import { SSO_PROVIDER_ID } from "@/lib/sso";

// Mode SSO : pas de formulaire, on part directement vers Authelia.
export default function SsoRedirect() {
  useEffect(() => {
    void signIn(SSO_PROVIDER_ID, { callbackUrl: "/" });
  }, []);

  return (
    <main className="login-card">
      <h1>Connexion</h1>
      <p>Redirection vers la connexion SSO…</p>
      <button className="btn" type="button" onClick={() => void signIn(SSO_PROVIDER_ID, { callbackUrl: "/" })}>
        Se connecter avec le SSO
      </button>
    </main>
  );
}
