// Exécuté par Next avant le code des pages. Zod essaie « new Function » pour aller plus vite, puis s'en passe si la CSP l'interdit : sans effet pour le
// visiteur, mais signalé comme une violation dans la console. Réglage officiel « jitless », posé sur l'objet global que zod lit au chargement :
// zod n'est pas importé ici, sinon il alourdirait toutes les pages.
const global_ = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
global_.__zod_globalConfig = { ...global_.__zod_globalConfig, jitless: true };

export {};
