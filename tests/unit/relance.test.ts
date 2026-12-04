import { describe, it, expect } from "vitest";
import { echeance, estARelancer } from "@/domain/relance";

const MAINTENANT = new Date("2026-12-20T12:00:00Z");

function candidature(surcharge: Partial<Parameters<typeof estARelancer>[0]> = {}) {
  return { statut: "POSTULE" as const, dateCandidature: "2026-12-01", relances: [], entretiens: [], ...surcharge };
}

describe("estARelancer", () => {
  it("attend 10 jours", () => {
    expect(estARelancer(candidature({ dateCandidature: "2026-12-11" }), MAINTENANT)).toBe(false);
    expect(estARelancer(candidature({ dateCandidature: "2026-12-10" }), MAINTENANT)).toBe(true);
  });

  it("ne concerne que Postulé et Entretiens", () => {
    expect(estARelancer(candidature({ statut: "ENTRETIENS" }), MAINTENANT)).toBe(true);
    for (const statut of ["A_POSTULER", "OFFRE", "CLOSE"] as const) {
      expect(estARelancer(candidature({ statut }), MAINTENANT)).toBe(false);
    }
  });

  it("se tait quand un entretien est à venir", () => {
    const entretiens = [{ dateHeure: new Date("2026-12-22T09:00:00Z") }];
    expect(estARelancer(candidature({ entretiens }), MAINTENANT)).toBe(false);
  });

  it("repart d'un entretien passé récent", () => {
    const entretiens = [{ dateHeure: new Date("2026-12-18T09:00:00Z") }];
    expect(estARelancer(candidature({ entretiens }), MAINTENANT)).toBe(false);
  });

  it("repart de la relance la plus récente", () => {
    const relances = [{ date: "2026-12-02" }, { date: "2026-12-15" }];
    expect(estARelancer(candidature({ relances }), MAINTENANT)).toBe(false);
  });

  it("se tait sans aucun contact", () => {
    expect(estARelancer(candidature({ dateCandidature: null }), MAINTENANT)).toBe(false);
  });

  it("ignore une relance datée dans le futur", () => {
    expect(estARelancer(candidature({ relances: [{ date: "2026-12-25" }] }), MAINTENANT)).toBe(true);
  });
});

describe("echeance", () => {
  const AUJOURDHUI = "2026-12-20";

  it("signale une date limite dépassée ou à 7 jours au plus", () => {
    expect(echeance("A_POSTULER", "2026-12-19", AUJOURDHUI)).toBe("depassee");
    expect(echeance("A_POSTULER", "2026-12-20", AUJOURDHUI)).toBe("proche");
    expect(echeance("A_POSTULER", "2026-12-27", AUJOURDHUI)).toBe("proche");
    expect(echeance("A_POSTULER", "2026-12-28", AUJOURDHUI)).toBeNull();
  });

  it("ne concerne que À postuler", () => {
    expect(echeance("POSTULE", "2026-12-20", AUJOURDHUI)).toBeNull();
    expect(echeance("A_POSTULER", null, AUJOURDHUI)).toBeNull();
  });
});
