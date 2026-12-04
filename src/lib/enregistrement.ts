export type EtatEnregistrement = "repos" | "en_cours" | "enregistre" | "erreur";

type Retour = { ok: true } | { ok: false; message: string };

/** Enregistrement différé d'un champ : une pause ou la sortie du champ déclenche l'envoi. */
export function creerFileEnregistrement(o: {
  initiale: string;
  enregistrer: (valeur: string) => Promise<Retour>;
  surEtat: (etat: EtatEnregistrement, message?: string) => void;
  delai?: number;
}) {
  let courante = o.initiale;
  let sauvee = o.initiale;
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  let chaine: Promise<void> = Promise.resolve();

  function vider() {
    clearTimeout(minuteur);
    chaine = chaine.then(async () => {
      if (courante === sauvee) return;
      const valeur = courante;
      o.surEtat("en_cours");
      try {
        const retour = await o.enregistrer(valeur);
        if (retour.ok) {
          sauvee = valeur;
          o.surEtat("enregistre");
        } else {
          o.surEtat("erreur", retour.message);
        }
      } catch {
        o.surEtat("erreur", "Une erreur inattendue est survenue.");
      }
    });
    return chaine;
  }

  return {
    saisir(valeur: string) {
      courante = valeur;
      clearTimeout(minuteur);
      minuteur = setTimeout(vider, o.delai ?? 800);
    },
    vider,
    /** Adopte une valeur changée côté serveur, sauf saisie en attente. */
    synchroniser(valeur: string) {
      if (courante !== sauvee || valeur === sauvee.trim()) return false;
      courante = sauvee = valeur;
      return true;
    },
  };
}
