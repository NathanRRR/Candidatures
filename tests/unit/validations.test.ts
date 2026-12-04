import { describe, it, expect } from "vitest";
import { contactSchema, creationSchema, entretienSchema, modificationSchema } from "@/lib/validations";

describe("validations", () => {
  it("accepte une candidature minimale et applique le statut par défaut", () => {
    expect(creationSchema.parse({ entreprise: " Acme ", poste: "Dev" })).toEqual({
      entreprise: "Acme",
      poste: "Dev",
      statut: "A_POSTULER",
    });
  });

  it("refuse une entreprise vide", () => {
    expect(() => creationSchema.parse({ entreprise: "  ", poste: "Dev" })).toThrow("L'entreprise est requise");
  });

  it("ne renvoie que les champs fournis et vide en null", () => {
    expect(modificationSchema.parse({ notes: "", salaireMin: "" })).toEqual({ notes: null, salaireMin: null });
    expect(modificationSchema.parse({ salaireMin: "42000" })).toEqual({ salaireMin: 42000 });
  });

  it("refuse une date mal formée", () => {
    expect(() => modificationSchema.parse({ dateLimite: "04/12/2026" })).toThrow("La date n'est pas valide.");
  });

  it("valide un entretien et un contact", () => {
    expect(() => entretienSchema.parse({ dateHeure: "demain", type: "VISIO" })).toThrow();
    expect(() => contactSchema.parse({ nom: "Jane", email: "pas-un-email" })).toThrow("email");
    expect(contactSchema.parse({ nom: "Jane", email: "" }).email).toBeNull();
  });
});
