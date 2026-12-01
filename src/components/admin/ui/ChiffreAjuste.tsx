"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

// Taille minimale du texte du site (DESIGN.md, décision du 2026-11-16) : jamais en dessous, même pour faire tenir un montant.
export const TAILLE_MIN_PX = 16;
// Marge de sécurité sur la largeur calculée (crénage, arrondis de rendu) : le chiffre vise 97 % de la place.
const MARGE = 0.97;

// Taille à donner au chiffre : celle de la classe s'il tient, sinon réduite en proportion (la largeur d'un texte est proportionnelle à sa taille
// de police), jamais sous 16 px. « retour » : même à 16 px, il ne tient pas sur une ligne et doit passer à la ligne (jamais coupé).
export function tailleAjustee(base: number, largeurABase: number, dispo: number): { taille: number | null; retour: boolean } {
  if (!(base > 0) || !(dispo > 0) || largeurABase <= dispo) return { taille: null, retour: false };
  const taille = Math.floor((base * dispo * MARGE) / largeurABase);
  if (taille >= TAILLE_MIN_PX) return { taille, retour: false };
  return { taille: TAILLE_MIN_PX, retour: (largeurABase * TAILLE_MIN_PX) / base > dispo };
}

// Chiffre d'une carte de l'admin qui s'adapte à la largeur de sa carte : écrit à la taille de sa classe (t-h2, t-h3) quand il tient sur une
// ligne, sinon réduit juste assez pour tenir (jamais sous 16 px). S'il ne tient pas même à 16 px, il passe à la ligne : le texte n'est jamais coupé
// ni masqué. Une seule mesure, à la taille de la classe, puis une seule écriture : la taille calculée n'est jamais relue en cours de changement.
// Recalculé (au plus une fois par image) quand la carte change de largeur (ResizeObserver), quand le texte change (MutationObserver :
// traduction du navigateur, par exemple) et à chaque police chargée (loadingdone : KOMA Chikara arrive souvent après le premier calcul).
// Avant l'hydratation (ou sans JavaScript), « overflow-wrap: anywhere » fait passer un long montant à la ligne plutôt que de déborder.
export function ChiffreAjuste({ className = "", children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const plage = document.createRange();
    // Environnement sans mesure de texte (jsdom des tests unitaires) : rien n'est imposé, le retour à la ligne reste le filet.
    if (typeof plage.getBoundingClientRect !== "function") return;
    const ajuster = () => {
      // Mesure à la taille de la classe, sur une ligne.
      el.style.fontSize = "";
      el.style.whiteSpace = "nowrap";
      el.style.overflowWrap = "normal";
      const base = parseFloat(getComputedStyle(el).fontSize);
      plage.selectNodeContents(el);
      const { taille, retour } = tailleAjustee(base, plage.getBoundingClientRect().width, el.clientWidth);
      if (taille !== null) el.style.fontSize = `${taille}px`;
      if (retour) {
        // Même à 16 px, pas la place : retour à la ligne plutôt que texte coupé.
        el.style.whiteSpace = "normal";
        el.style.overflowWrap = "anywhere";
      }
    };
    let image = 0;
    const planifier = () => {
      if (image) return;
      image = requestAnimationFrame(() => {
        image = 0;
        ajuster();
      });
    };
    ajuster();
    // Navigateur sans ResizeObserver : ajustement fait une fois, le retour à la ligne (overflow-wrap) reste le filet.
    const observateur = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(planifier);
    observateur?.observe(el.parentElement ?? el);
    // Seuls le texte et les enfants sont observés, pas les attributs que ajuster() modifie lui-même (aucune boucle).
    const mutations = new MutationObserver(planifier);
    mutations.observe(el, { childList: true, characterData: true, subtree: true });
    const polices = document.fonts;
    polices?.addEventListener?.("loadingdone", planifier);
    void polices?.ready.then(planifier);
    return () => {
      if (image) cancelAnimationFrame(image);
      observateur?.disconnect();
      mutations.disconnect();
      polices?.removeEventListener?.("loadingdone", planifier);
    };
  }, [children]);

  return (
    // transition-none, sur le chiffre et ses enfants : avec « réduire les animations », globals.css donne une durée de 0,01 ms à toutes les
    // transitions (propriété « all » par défaut) ; la taille de police changeait alors une image plus tard, et la mesure se faisait sur l'ancienne.
    <span ref={ref} data-chiffre-ajuste="" className={`block min-w-0 flex-1 transition-none [overflow-wrap:anywhere] [&_*]:transition-none ${className}`}>
      {children}
    </span>
  );
}
