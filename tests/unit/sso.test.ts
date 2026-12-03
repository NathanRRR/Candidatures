import { describe, expect, it } from "vitest";
import { autheliaProvider, isAllowedSsoProfile, isSsoMode, parseAllowedUsers } from "@/lib/sso";

const env = (vars: Record<string, string> = {}) => vars as unknown as NodeJS.ProcessEnv;

describe("isSsoMode", () => {
  it("n'active le SSO que si AUTH_MODE=sso", () => {
    expect(isSsoMode(env())).toBe(false);
    expect(isSsoMode(env({ AUTH_MODE: "password" }))).toBe(false);
    expect(isSsoMode(env({ AUTH_MODE: "sso" }))).toBe(true);
  });
});

describe("parseAllowedUsers", () => {
  it("découpe et nettoie la liste", () => {
    expect(parseAllowedUsers(" alice, bob ,,")).toEqual(["alice", "bob"]);
    expect(parseAllowedUsers(undefined)).toEqual([]);
  });
});

describe("isAllowedSsoProfile", () => {
  it("refuse un profil sans sub ou sans identifiant", () => {
    expect(isAllowedSsoProfile(undefined, [])).toBe(false);
    expect(isAllowedSsoProfile({ preferred_username: "alice" }, [])).toBe(false);
    expect(isAllowedSsoProfile({ sub: "x", preferred_username: " " }, [])).toBe(false);
  });

  it("accepte tout compte si la liste est vide", () => {
    expect(isAllowedSsoProfile({ sub: "x", preferred_username: "alice" }, [])).toBe(true);
  });

  it("filtre sur la liste", () => {
    expect(isAllowedSsoProfile({ sub: "x", preferred_username: "alice" }, ["alice"])).toBe(true);
    expect(isAllowedSsoProfile({ sub: "x", preferred_username: "eve" }, ["alice"])).toBe(false);
  });
});

describe("autheliaProvider", () => {
  it("pointe sur la découverte OIDC de l'émetteur et exige PKCE", () => {
    const provider = autheliaProvider(env({ SSO_ISSUER: "https://auth.exemple.test/", SSO_CLIENT_SECRET: "s" }));
    expect(provider.wellKnown).toBe("https://auth.exemple.test/.well-known/openid-configuration");
    expect(provider.clientId).toBe("emploi");
    expect(provider.checks).toEqual(["pkce", "state"]);
    expect(provider.idToken).toBe(true);
  });
});
