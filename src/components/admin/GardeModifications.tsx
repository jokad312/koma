"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";

type Signaler = (id: string, modifie: boolean) => void;

const ContexteGarde = createContext<Signaler | null>(null);

// Lien dont le suivi quitte la page : interne, même origine, même onglet, sans touche de modification, vers une autre page (même chemin et même
// recherche, avec ou sans ancre : aucune saisie n'est perdue, pas de confirmation).
function lienQuittantLaPage(e: MouseEvent): HTMLAnchorElement | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const cible = e.target instanceof Element ? e.target : null;
  const lien = cible?.closest("a[href]");
  if (!(lien instanceof HTMLAnchorElement)) return null;
  if ((lien.target && lien.target !== "_self") || lien.hasAttribute("download")) return null;
  let url: URL;
  try {
    url = new URL(lien.href, window.location.href);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
  return lien;
}

// C2-c (ajout 1) : garde de la page Réglages. Chaque élément (ligne de réglage, tranches de prix, héros) signale s'il garde une saisie non enregistrée.
// Tant qu'il y en a au moins une : rechargement ou fermeture de l'onglet → avertissement du navigateur (beforeunload) ; clic sur un lien interne →
// confirmation (texte traduit) ; un refus annule le clic, la saisie reste. Même règle pour l'envoi d'un formulaire marqué data-quitte-la-page
// (« Se déconnecter »). Une sortie acceptée ne redemande pas dans beforeunload. Précédent/Suivant du navigateur : hors garde (décision de Jonathan).
// Aucune saisie en attente : aucune confirmation.
export function GardeModifications({ message, children }: { message: string; children: ReactNode }) {
  const [modifies, setModifies] = useState<ReadonlySet<string>>(() => new Set());
  const signaler = useCallback<Signaler>((id, modifie) => {
    setModifies((avant) => {
      if (avant.has(id) === modifie) return avant;
      const apres = new Set(avant);
      if (modifie) apres.add(id);
      else apres.delete(id);
      return apres;
    });
  }, []);
  const actif = modifies.size > 0;
  // Sortie déjà confirmée (lien ou déconnexion) : la navigation complète qui suit ne doit pas redemander.
  const sortieAcceptee = useRef(false);

  useEffect(() => {
    sortieAcceptee.current = false;
    if (!actif) return;
    const avertir = (e: BeforeUnloadEvent) => {
      if (!sortieAcceptee.current) e.preventDefault();
    };
    const confirmer = (e: Event) => {
      if (window.confirm(message)) {
        sortieAcceptee.current = true;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    };
    // Phase de capture : la confirmation passe avant la navigation côté client des liens Next.js et avant l'action du formulaire (React).
    const surClic = (e: MouseEvent) => {
      if (lienQuittantLaPage(e)) confirmer(e);
    };
    const surEnvoi = (e: SubmitEvent) => {
      if (e.target instanceof HTMLFormElement && e.target.hasAttribute("data-quitte-la-page")) confirmer(e);
    };
    window.addEventListener("beforeunload", avertir);
    document.addEventListener("click", surClic, true);
    document.addEventListener("submit", surEnvoi, true);
    return () => {
      window.removeEventListener("beforeunload", avertir);
      document.removeEventListener("click", surClic, true);
      document.removeEventListener("submit", surEnvoi, true);
    };
  }, [actif, message]);

  return <ContexteGarde.Provider value={signaler}>{children}</ContexteGarde.Provider>;
}

// Signale au garde (s'il existe) qu'un élément garde ou non une saisie non enregistrée ; retiré au démontage.
export function useSignalerModification(modifie: boolean) {
  const signaler = useContext(ContexteGarde);
  const id = useId();
  useEffect(() => {
    signaler?.(id, modifie);
  }, [signaler, id, modifie]);
  useEffect(() => () => signaler?.(id, false), [signaler, id]);
}
