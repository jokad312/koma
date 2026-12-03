"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "@/i18n/navigation";

// C3 (décision 1B de Jonathan, 2026-12-03) : le compteur de messages du menu est relu après chaque changement d'adresse (page ou filtres), sans jamais retarder
// le cadre. La coquille admin est rendue une fois par le layout : elle s'affiche aussitôt avec la dernière valeur connue, puis le navigateur demande le nombre
// à jour (/api/admin/compteur-messages, droit vérifié sur le serveur). Réponse en erreur ou illisible : null (aucun compteur, jamais un faux zéro).
// Une valeur rendue de nouveau par le serveur (rafraîchissement après une action) remplace la valeur affichée.
// peutLire : le rôle a le droit de lire les messages (messages.traiter). Sinon : aucun compteur et aucune requête (décision du 2026-12-03).
export function useCompteurMessages(initial: number | null, peutLire: boolean): number | null {
  const chemin = usePathname();
  const parametres = useSearchParams()?.toString() ?? "";
  const [compteur, setCompteur] = useState(initial);
  const [initialPrecedent, setInitialPrecedent] = useState(initial);
  if (initial !== initialPrecedent) {
    setInitialPrecedent(initial);
    setCompteur(initial);
  }
  const premierRendu = useRef(true);

  useEffect(() => {
    if (!peutLire) return;
    // Au premier affichage, la valeur vient d'être lue par le serveur : pas de seconde lecture. (En développement, le mode strict de React rejoue l'effet :
    // une lecture de plus a lieu au premier affichage ; sans effet en production.)
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    const annulation = new AbortController();
    fetch("/api/admin/compteur-messages", { cache: "no-store", signal: annulation.signal })
      .then(async (reponse) => {
        const corps = (await reponse.json()) as { nombre?: unknown };
        setCompteur(reponse.ok && typeof corps.nombre === "number" ? corps.nombre : null);
      })
      .catch(() => {
        if (!annulation.signal.aborted) setCompteur(null);
      });
    return () => annulation.abort();
  }, [chemin, parametres, peutLire]);

  return peutLire ? compteur : null;
}
