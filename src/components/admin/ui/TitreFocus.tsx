"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Titre de niveau 1 qui reçoit le focus à l'arrivée sur la page (C1 : après « Voir plus » du tableau de bord, le clavier et le lecteur d'écran
// partent du titre, pas du haut de la coque). tabIndex -1 : focusable par le script, hors de l'ordre de tabulation.
// Le focus n'est pris que s'il n'est posé nulle part (document.body) : un focus déjà placé par l'utilisateur avant l'hydratation n'est jamais volé.
export function TitreFocus({ children, className = "" }: { children: ReactNode; className?: string }) {
  const titre = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const actif = document.activeElement;
    if (actif === null || actif === document.body) titre.current?.focus({ preventScroll: true });
  }, []);
  return (
    <h1 ref={titre} tabIndex={-1} className={`focus:outline-none ${className}`}>
      {children}
    </h1>
  );
}
