"use client";

import type { RefObject } from "react";
import { CLASSES_SECONDAIRE } from "@/components/ui/classes";

type Props = {
  refChamp: RefObject<HTMLInputElement | null>;
  id: string;
  name?: string;
  accept: string;
  // Textes visibles : bouton (« Choisir une photo »), nom choisi (« Photo choisie : {nom} »), aucun fichier (« Aucune photo choisie »).
  bouton: string;
  texteChoisi: (nom: string) => string;
  texteAucun: string;
  // Identifiant de l'aide du champ (texte des formats), lue avant le nom du fichier.
  aide: string;
  nom: string | null;
  surChoix: (nom: string | null) => void;
  desactive: boolean;
  // Erreur du champ : affichée sous le champ, reliée par aria-describedby (lue en premier) et marquée par aria-invalid.
  erreur?: string | null;
};

// Champ fichier en français (C2-a, retour du 2026-12-01 ; commun depuis C2-d) : l'affichage natif (« Choose File / No file chosen ») dépend de la
// langue du navigateur. Le libellé est le bouton visible ; le champ natif, masqué visuellement, reste atteignable au clavier (focus montré sur la
// pastille, Entrée ou Espace ouvrent le sélecteur) ; le nom du fichier choisi est affiché et annoncé avec le champ. Style discret (bouton secondaire,
// contour, comme « Enregistrer » des réglages) : le seul bouton rouge de chaque éditeur reste celui qui envoie ou enregistre (retour du 2026-12-03).
export function ChampFichier({ refChamp, id, name, accept, bouton, texteChoisi, texteAucun, aide, nom, surChoix, desactive, erreur = null }: Props) {
  const idErreur = `${id}-erreur`;
  const decrit = [erreur ? idErreur : null, aide, `${id}-nom`].filter(Boolean).join(" ");
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary has-[:disabled]:opacity-60">
          <label
            htmlFor={id}
            className={`${CLASSES_SECONDAIRE} cursor-pointer`}
          >
            {bouton}
          </label>
          <input
            ref={refChamp}
            id={id}
            name={name}
            type="file"
            accept={accept}
            disabled={desactive}
            onChange={(e) => surChoix(e.target.files?.[0]?.name ?? null)}
            aria-invalid={erreur ? true : undefined}
            aria-describedby={decrit}
            className="sr-only"
          />
        </div>
        <p id={`${id}-nom`} className="t-small min-w-0 break-all text-text-secondary">
          {nom ? texteChoisi(nom) : texteAucun}
        </p>
      </div>
      {erreur ? (
        <p id={idErreur} role="alert" className="t-small text-danger">
          {erreur}
        </p>
      ) : null}
    </>
  );
}
