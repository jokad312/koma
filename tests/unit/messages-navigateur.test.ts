import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import fr from "../../messages/fr.json";
import { choisirMessages, ESPACES_ADMIN, ESPACES_NAVIGATEUR } from "@/i18n/messages-navigateur";

// Story 9.11 (gain 1) : le navigateur ne reçoit que les espaces de ESPACES_NAVIGATEUR (site) et ESPACES_ADMIN (sous /admin).
// Ce test suit les imports depuis chaque fichier de src/app : dès qu'un fichier « use client » est atteint, lui et tout ce qu'il importe
// tournent dans le navigateur, et chaque useTranslations("Espace…") qu'ils contiennent doit trouver son espace dans la liste de sa zone.

const RACINE = resolve(__dirname, "../..");
const SRC = join(RACINE, "src");

// Espace passé en paramètre (non littéral) : les valeurs possibles, relues dans le type du composant.
const ESPACES_PARAMETRES: Record<string, string[]> = {
  [join("components", "commande", "LibelleVariante.tsx")]: ["Panier", "Commande"],
};

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? fichiers(join(dossier, e.name)) : /\.tsx?$/.test(e.name) ? [join(dossier, e.name)] : [],
  );
}

function resoudre(depuis: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(depuis), spec) : null;
  if (!base) return null;
  for (const c of [`${base}.tsx`, `${base}.ts`, base, join(base, "index.tsx"), join(base, "index.ts")]) {
    if (/\.tsx?$/.test(c) && existsSync(c)) return c;
  }
  return null;
}

type Lu = { imports: string[]; client: boolean; espaces: string[] };
const cache = new Map<string, Lu>();
function lire(f: string): Lu {
  const deja = cache.get(f);
  if (deja) return deja;
  const texte = readFileSync(f, "utf8");
  const imports = [...texte.matchAll(/(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)]
    .map((m) => resoudre(f, m[1] ?? m[2]))
    .filter((x): x is string => x !== null);
  const espaces: string[] = [];
  for (const appel of texte.matchAll(/useTranslations\(([^)]*)\)/g)) {
    const litteraux = [...appel[1].matchAll(/["'`]([A-Z][A-Za-z]*)[.A-Za-z]*["'`]/g)].map((x) => x[1]);
    if (litteraux.length > 0) espaces.push(...litteraux);
    else {
      const declares = ESPACES_PARAMETRES[f.slice(SRC.length + 1)];
      if (!declares) throw new Error(`${f} : useTranslations sans espace littéral ; le déclarer dans ESPACES_PARAMETRES`);
      espaces.push(...declares);
    }
  }
  const lu = { imports, client: /^\s*["']use client["']/.test(texte), espaces };
  cache.set(f, lu);
  return lu;
}

// Espaces lus dans le navigateur depuis ces fichiers de départ, avec le fichier qui les lit.
function espacesNavigateur(departs: string[]): Map<string, string> {
  const vus = new Set<string>();
  const trouves = new Map<string, string>();
  const pile: [string, boolean][] = departs.map((f) => [f, false]);
  while (pile.length > 0) {
    const [f, dejaClient] = pile.pop()!;
    if (vus.has(`${f}|${dejaClient}`)) continue;
    vus.add(`${f}|${dejaClient}`);
    const lu = lire(f);
    const client = dejaClient || lu.client;
    if (client) for (const e of lu.espaces) if (!trouves.has(e)) trouves.set(e, f.slice(RACINE.length + 1));
    for (const g of lu.imports) pile.push([g, client]);
  }
  return trouves;
}

const app = fichiers(join(SRC, "app"));
const estAdmin = (f: string) => f.includes(`${sep}[locale]${sep}admin${sep}`);

describe("Traductions envoyées au navigateur (9.11)", () => {
  it("chaque espace listé existe dans les traductions, et les deux listes sont distinctes", () => {
    for (const e of [...ESPACES_NAVIGATEUR, ...ESPACES_ADMIN]) expect(Object.keys(fr), e).toContain(e);
    expect(ESPACES_NAVIGATEUR.filter((e) => (ESPACES_ADMIN as readonly string[]).includes(e))).toEqual([]);
  });

  it("site public : tout espace lu dans le navigateur est dans ESPACES_NAVIGATEUR (jamais « Admin »)", () => {
    const manquants = [...espacesNavigateur(app.filter((f) => !estAdmin(f)))].filter(([e]) => !(ESPACES_NAVIGATEUR as readonly string[]).includes(e));
    expect(manquants).toEqual([]);
  });

  it("admin : tout espace lu dans le navigateur est dans ESPACES_NAVIGATEUR ou ESPACES_ADMIN", () => {
    const permis: readonly string[] = [...ESPACES_NAVIGATEUR, ...ESPACES_ADMIN];
    const manquants = [...espacesNavigateur(app.filter(estAdmin))].filter(([e]) => !permis.includes(e));
    expect(manquants).toEqual([]);
  });

  it("le site n'envoie pas l'admin, les emails, les textes légaux ni les métadonnées", () => {
    const envoyes = Object.keys(choisirMessages(fr, ESPACES_NAVIGATEUR));
    for (const absent of ["Admin", "Emails", "Legal", "Metadata"]) expect(envoyes).not.toContain(absent);
    expect(JSON.stringify(choisirMessages(fr, ESPACES_NAVIGATEUR)).length).toBeLessThan(JSON.stringify(fr).length / 2);
  });

  it("choisirMessages ignore un espace absent", () => {
    expect(choisirMessages({ A: { x: "1" } }, ["A", "B"])).toEqual({ A: { x: "1" } });
  });
});
