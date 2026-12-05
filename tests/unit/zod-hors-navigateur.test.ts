import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

// Story 9.11 (gain 4) : zod (environ 30 Ko de JavaScript compressé) ne part pas dans le navigateur avec les pages publiques. Le test suit les
// imports depuis chaque fichier public de src/app ; dès qu'un fichier « use client » est atteint, lui et ce qu'il importe tournent dans le
// navigateur (une action serveur « use server » n'y envoie pas son code : le parcours s'y arrête ; un « import type » non plus).
// Exceptions connues, propres à leur page (bibliothèque, suivi de paiement, candidature Stand, envoi de photo du Compte ; hors des pages
// mesurées) : envois et lecteurs qui lisent lib/env dans le navigateur. À retirer quand elles seront traitées.
const EXCEPTIONS = [
  join("components", "bibliotheque", "LecteurVideoKit.tsx"),
  join("components", "commande", "SuiviPaiement.tsx"),
  join("components", "festival", "FormulaireCandidature.tsx"),
  join("components", "compte", "EnvoiPhotoClient.tsx"),
];

const SRC = resolve(__dirname, "../../src");
const fichiers = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? fichiers(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []));

function resoudre(depuis: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(depuis), spec) : null;
  if (!base) return null;
  for (const c of [`${base}.tsx`, `${base}.ts`, join(base, "index.tsx"), join(base, "index.ts")]) if (existsSync(c)) return c;
  return null;
}

type Lu = { imports: string[]; client: boolean; serveur: boolean };
const cache = new Map<string, Lu>();
function lire(f: string): Lu {
  let lu = cache.get(f);
  if (!lu) {
    const t = readFileSync(f, "utf8");
    lu = {
      imports: [...t.matchAll(/^(?:import|export)\s(?!type\s)[^;]*?from\s+["']([^"']+)["']/gm)].map((m) => m[1]),
      client: /^\s*["']use client["']/.test(t),
      serveur: /^\s*["']use server["']/.test(t),
    };
    cache.set(f, lu);
  }
  return lu;
}

describe("zod hors du navigateur (9.11)", () => {
  it("aucun composant navigateur d'une page publique n'importe zod, hors exceptions nommées", () => {
    const fautifs = new Set<string>();
    const vus = new Set<string>();
    const pile: [string, boolean, string][] = fichiers(join(SRC, "app"))
      .filter((f) => !f.includes(`${sep}[locale]${sep}admin${sep}`))
      .map((f) => [f, false, ""]);
    while (pile.length > 0) {
      const [f, dejaClient, entree] = pile.pop()!;
      const cle = `${f}|${dejaClient}|${entree}`;
      if (vus.has(cle)) continue;
      vus.add(cle);
      const lu = lire(f);
      if (dejaClient && lu.serveur) continue;
      const client = dejaClient || lu.client;
      const racineClient = !dejaClient && lu.client ? f.slice(SRC.length + 1) : entree;
      if (EXCEPTIONS.includes(racineClient)) continue;
      if (client && lu.imports.some((s) => s === "zod" || s.startsWith("zod/"))) fautifs.add(`${racineClient} → ${f.slice(SRC.length + 1)}`);
      for (const s of lu.imports) {
        const g = resoudre(f, s);
        if (g) pile.push([g, client, racineClient]);
      }
    }
    expect([...fautifs]).toEqual([]);
  });
});
