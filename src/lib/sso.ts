import type { OAuthConfig } from "next-auth/providers/oauth";

// Connexion par le SSO Authelia (auth.rivierenathan.fr) en OIDC, activée par AUTH_MODE=sso.
// Le mode par défaut reste le formulaire email + mot de passe (CredentialsProvider).
//
// Variables : SSO_ISSUER (défaut https://auth.rivierenathan.fr), SSO_CLIENT_ID (défaut "emploi"),
// SSO_CLIENT_SECRET (obligatoire en mode sso), SSO_ALLOWED_USERS (liste séparée par des virgules,
// vide = tout compte qu'Authelia laisse passer ; Authelia limite déjà ce client au groupe admins).

export const SSO_PROVIDER_ID = "authelia";

export type AutheliaProfile = {
  sub: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  groups?: string[];
};

export function isSsoMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.AUTH_MODE === "sso";
}

export function parseAllowedUsers(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

/** Vrai si ce profil OIDC peut ouvrir une session dans l'app. */
export function isAllowedSsoProfile(profile: Partial<AutheliaProfile> | undefined, allowedUsers: string[]): boolean {
  const username = profile?.preferred_username?.trim();
  if (!profile?.sub || !username) return false;
  return allowedUsers.length === 0 || allowedUsers.includes(username);
}

export function autheliaProvider(env: NodeJS.ProcessEnv = process.env): OAuthConfig<AutheliaProfile> {
  const issuer = (env.SSO_ISSUER || "https://auth.rivierenathan.fr").replace(/\/$/, "");
  return {
    id: SSO_PROVIDER_ID,
    name: "Authelia",
    type: "oauth",
    wellKnown: `${issuer}/.well-known/openid-configuration`,
    clientId: env.SSO_CLIENT_ID || "emploi",
    clientSecret: env.SSO_CLIENT_SECRET,
    authorization: { params: { scope: "openid profile email groups" } },
    idToken: true,
    checks: ["pkce", "state"],
    profile(profile) {
      return {
        id: profile.sub,
        name: profile.name ?? profile.preferred_username ?? null,
        email: profile.email ?? null,
      };
    },
  };
}
