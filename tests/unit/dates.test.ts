import { describe, it, expect } from "vitest";
import { ecartJours, jourDe } from "@/domain/dates";

describe("dates", () => {
  it("donne le jour à l'heure de La Réunion (UTC+4)", () => {
    expect(jourDe(new Date("2026-12-04T19:30:00Z"))).toBe("2026-12-04");
    expect(jourDe(new Date("2026-12-04T20:30:00Z"))).toBe("2026-12-05");
    expect(jourDe(new Date("2026-07-01T10:00:00Z"))).toBe("2026-07-01");
  });

  it("compte les jours entre deux dates, changement d'heure compris", () => {
    expect(ecartJours("2026-10-20", "2026-10-30")).toBe(10);
    expect(ecartJours("2026-12-05", "2026-12-01")).toBe(-4);
  });
});
