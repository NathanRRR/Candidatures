import { describe, it, expect } from "vitest";
import { changerStatut } from "@/domain/statuts";
import { RegleMetierError } from "@/lib/errors";

const AUJOURDHUI = "2026-12-04";

describe("changerStatut", () => {
  it("exige un motif pour clore", () => {
    expect(() => changerStatut({ dateCandidature: null }, "CLOSE", null, AUJOURDHUI)).toThrow(RegleMetierError);
  });

  it("conserve le motif à la clôture", () => {
    expect(changerStatut({ dateCandidature: null }, "CLOSE", "REFUS", AUJOURDHUI).motifCloture).toBe("REFUS");
  });

  it("efface le motif en sortant de Close", () => {
    expect(changerStatut({ dateCandidature: null }, "OFFRE", "REFUS", AUJOURDHUI).motifCloture).toBeNull();
  });

  it("date la candidature au passage à Postulé", () => {
    expect(changerStatut({ dateCandidature: null }, "POSTULE", null, AUJOURDHUI).dateCandidature).toBe(AUJOURDHUI);
  });

  it("garde une date de candidature existante", () => {
    expect(changerStatut({ dateCandidature: "2026-11-01" }, "POSTULE", null, AUJOURDHUI).dateCandidature).toBe(
      "2026-11-01"
    );
  });

  it("ne date pas les autres statuts", () => {
    expect(changerStatut({ dateCandidature: null }, "ENTRETIENS", null, AUJOURDHUI).dateCandidature).toBeNull();
  });
});
