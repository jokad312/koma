import type { PhotoAdmin } from "./admin-types";

// Liste de la Galerie de l'admin (C2-a, modèle C de la maquette) : vue et page lues dans l'adresse, appliquées aux photos déjà lues
// (lirePhotosAdmin, aucune nouvelle requête). Fonctions pures, testées seules.

// « À traiter » (par défaut) regroupe les trois files qui attendent une décision ; chaque file a aussi sa propre pastille.
export const VUES_GALERIE = ["a-traiter", "a-valider", "realisations", "retraits", "publiees"] as const;
export type VueGalerie = (typeof VUES_GALERIE)[number];
export type FileGalerie = "a-valider" | "realisations" | "retraits" | "publiees";

export const PHOTOS_PAR_PAGE = 20;
const PAGE_MAX = 100_000;

export type ParametresGalerie = { vue: VueGalerie; page: number };

function premiere(valeur: unknown): unknown {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

// Valeur inconnue ou absente : « À traiter ».
export function vueGalerieValide(valeur: unknown): VueGalerie {
  const v = premiere(valeur);
  return VUES_GALERIE.find((x) => x === v) ?? "a-traiter";
}

export function pageGalerieValide(valeur: unknown): number {
  const v = premiere(valeur);
  if (typeof v !== "string" || !/^[0-9]{1,6}$/.test(v)) return 1;
  const n = Number(v);
  return n >= 1 && n <= PAGE_MAX ? n : 1;
}

// File d'une photo, mêmes règles que la story 8.2 : en attente (photo simple ou Réalisation), publiée avec ou sans retrait demandé.
export function fileDe(p: PhotoAdmin): FileGalerie {
  if (p.statut === "en_attente") return p.realisation ? "realisations" : "a-valider";
  return p.retraitDemande ? "retraits" : "publiees";
}

const ORDRE_A_TRAITER: readonly FileGalerie[] = ["a-valider", "realisations", "retraits"];

// Photos d'une vue ; « À traiter » garde l'ordre des files (à valider, Réalisations, retraits), puis l'ordre de lecture dans chaque file.
export function photosDeLaVue(photos: readonly PhotoAdmin[], vue: VueGalerie): PhotoAdmin[] {
  if (vue !== "a-traiter") return photos.filter((p) => fileDe(p) === vue);
  return ORDRE_A_TRAITER.flatMap((f) => photos.filter((p) => fileDe(p) === f));
}

export function compterFiles(photos: readonly PhotoAdmin[]): Record<FileGalerie, number> {
  const n: Record<FileGalerie, number> = { "a-valider": 0, realisations: 0, retraits: 0, publiees: 0 };
  for (const p of photos) n[fileDe(p)] += 1;
  return n;
}

// Page demandée ramenée à la dernière page existante (jamais « page 9 / 3 »).
export function paginerPhotos<T>(lignes: readonly T[], page: number): { lignes: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(lignes.length / PHOTOS_PAR_PAGE));
  const courante = Math.min(Math.max(1, page), pages);
  const debut = (courante - 1) * PHOTOS_PAR_PAGE;
  return { lignes: lignes.slice(debut, debut + PHOTOS_PAR_PAGE), page: courante, pages };
}

// Adresse de la liste (vue « À traiter » et page 1 omises) ; « deposer » ouvre la fenêtre de dépôt sur la même route (Q23).
export function adresseGalerie(p: ParametresGalerie, fenetre?: { deposer: true }): string {
  const s = new URLSearchParams();
  if (p.vue !== "a-traiter") s.set("vue", p.vue);
  if (p.page > 1) s.set("page", String(p.page));
  if (fenetre?.deposer) s.set("deposer", "1");
  const texte = s.toString();
  return texte ? `/admin/galerie?${texte}` : "/admin/galerie";
}
