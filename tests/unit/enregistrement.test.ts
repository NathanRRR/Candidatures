import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { creerFileEnregistrement } from "@/lib/enregistrement";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function monter(enregistrer = vi.fn(async (_v: string) => ({ ok: true as const }))) {
  const surEtat = vi.fn();
  const file = creerFileEnregistrement({ initiale: "a", enregistrer, surEtat, delai: 800 });
  return { file, enregistrer, surEtat };
}

describe("file d'enregistrement", () => {
  it("n'envoie qu'une fois, après la pause", async () => {
    const { file, enregistrer, surEtat } = monter();
    file.saisir("ab");
    file.saisir("abc");
    await vi.advanceTimersByTimeAsync(799);
    expect(enregistrer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(enregistrer.mock.calls).toEqual([["abc"]]);
    expect(surEtat).toHaveBeenLastCalledWith("enregistre");
  });

  it("envoie tout de suite quand on vide, et rien si rien n'a changé", async () => {
    const { file, enregistrer } = monter();
    await file.vider();
    expect(enregistrer).not.toHaveBeenCalled();
    file.saisir("b");
    await file.vider();
    await vi.advanceTimersByTimeAsync(2000);
    expect(enregistrer).toHaveBeenCalledTimes(1);
  });

  it("garde les envois dans l'ordre", async () => {
    const recus: string[] = [];
    const lent = vi.fn(async (v: string) => {
      await new Promise((r) => setTimeout(r, v === "b" ? 500 : 10));
      recus.push(v);
      return { ok: true as const };
    });
    const { file } = monter(lent);
    file.saisir("b");
    const premier = file.vider();
    await vi.advanceTimersByTimeAsync(0);
    file.saisir("c");
    const second = file.vider();
    await vi.advanceTimersByTimeAsync(1000);
    await Promise.all([premier, second]);
    expect(recus).toEqual(["b", "c"]);
  });

  it("signale une erreur et permet de réessayer", async () => {
    const enregistrer = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, message: "Refusé" })
      .mockRejectedValueOnce(new Error("réseau"))
      .mockResolvedValue({ ok: true });
    const { file, surEtat } = monter(enregistrer);
    file.saisir("b");
    await file.vider();
    expect(surEtat).toHaveBeenLastCalledWith("erreur", "Refusé");
    await file.vider();
    expect(surEtat).toHaveBeenLastCalledWith("erreur", "Une erreur inattendue est survenue.");
    await file.vider();
    expect(surEtat).toHaveBeenLastCalledWith("enregistre");
  });

  it("adopte une valeur venue du serveur seulement sans saisie en attente", async () => {
    const { file } = monter();
    expect(file.synchroniser("serveur")).toBe(true);
    file.saisir("en cours");
    expect(file.synchroniser("autre")).toBe(false);
    file.saisir("mot ");
    await file.vider();
    // Le serveur retire les espaces : ne pas les arracher au champ.
    expect(file.synchroniser("mot")).toBe(false);
  });
});
