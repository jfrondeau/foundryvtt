#!/usr/bin/env node
/**
 * Markdown → entrée de journal Foundry VTT (JSON importable).
 *
 * Découpe un fichier markdown en PAGES (un titre `# ` = une page) et produit le JSON au
 * schéma `JournalEntry`, pages en `format: 2` (markdown natif Foundry — aucune conversion,
 * les enrichers passent intacts).
 *
 * ── L'idée centrale : des identifiants DÉTERMINISTES ──────────────────────────
 * Chaque journal et chaque page reçoit un `_id` dérivé par hachage d'une **clé stable**
 * (`ch6-chateau-naerytar/2a-chatelet-superieur`). Deux conséquences :
 *
 *   1. On connaît l'UUID d'une page AVANT de l'avoir créée → on peut écrire dès maintenant
 *      un lien vers un journal qui n'existe pas encore (référence en avant) ;
 *   2. Régénérer et réimporter écrase proprement au lieu de dupliquer (même clé = même id).
 *
 * D'où la macro `@Page[<cléJournal>/<clépage>]{libellé}`, résolue à la génération.
 * `@Page[#<clépage>]{…}` vise une page du MÊME journal.
 *
 * ── Ce dont dépend chaque lien produit ────────────────────────────────────────
 * Les liens **internes au journal** sortent en forme RELATIVE (`@UUID[.<pageId>]`) : ils ne
 * dépendent que de l'id des PAGES, dérivé de la clé, donc identique partout. Le JSON
 * s'importe alors dans n'importe quelle entrée, sur n'importe quel serveur, par le simple
 * clic droit → « Importer des données ».
 *
 * ⚠️ Les liens **entre journaux**, eux, portent l'id du journal visé : ils ne survivent que
 * si l'import préserve les `_id`, donc via la macro (`import-macro.js`, `keepId: true`). Le
 * clic droit → « Importer des données » conserve l'id de l'entrée de DESTINATION
 * (`preserveOnImport: ["_id", "sort", "ownership", "folder"]`) : une entrée recréée à la main
 * reçoit un id neuf, et tout lien pré-calculé vers elle vire au rouge.
 *
 * Usage :
 *   node make-journal.mjs <source.md> [--out <dossier>]
 *   node make-journal.mjs <source.md> --manifest    # liste les UUID sans rien écrire
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Lit un argument nommé de la ligne de commande. */
function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
}

/**
 * Identifiant Foundry (16 caractères alphanumériques) dérivé d'une clé stable.
 * Déterministe : même clé → même id, sur n'importe quelle machine.
 */
function idFor(key) {
  const hash = crypto.createHash("sha256").update(key).digest();
  let out = "";
  for (let i = 0; i < 16; i++) out += ALPHABET[hash[i] % ALPHABET.length];
  return out;
}

/**
 * Registre optionnel `keys.json` (racine du skill) : clé de journal → identifiant Foundry
 * RÉEL. Sert quand le journal existe déjà dans le monde (créé à la main, ou hérité) : on
 * épingle son id au lieu d'en dériver un. Le registre est lu par TOUS les fichiers source,
 * donc un `@Page[ch6-…/…]` écrit ailleurs vise le bon journal.
 *
 * Les identifiants de PAGES restent dérivés de la clé (`<cléJournal>/<clépage>`) : ils ne
 * dépendent pas de l'id du journal.
 */
const REGISTRY = (() => {
  const file = path.join(HERE, "..", "keys.json");
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return {}; }
})();

/** Identifiant d'un JOURNAL : épinglé par le registre, sinon dérivé de sa clé. */
function journalIdFor(key) {
  return REGISTRY[key] ?? idFor(key);
}

/**
 * Convertisseur markdown → HTML : la bibliothèque `showdown` de l'installation Foundry, avec
 * les options `CONST.SHOWDOWN_OPTIONS`, pour produire le même HTML que le serveur.
 *
 * ── Pourquoi pré-rendre, alors que Foundry sait le faire ──────────────────────
 * Il ne le fait que sur une opération de PAGE (`JournalEntryPage#_preCreate` /
 * `#_preUpdate` régénèrent `text.content` depuis `text.markdown`). Un import qui remplace en
 * bloc la collection `pages` d'un journal ne passe PAS par ces crochets : le `content` livré
 * est le seul qui existera. Sans lui, la page s'importe avec son titre et un corps vide —
 * constaté sur le monde, `content` absent sur les 12 pages.
 *
 * Ce `content` n'est qu'une valeur de départ : dès que le MJ édite la page dans Foundry,
 * `_preUpdate` le régénère à partir du markdown retouché. Il ne fige donc rien.
 */
const CONVERTER = await (async () => {
  const OPTIONS = {
    disableForced4SpacesIndentedSublists: true, noHeaderId: true, parseImgDimensions: true,
    strikethrough: true, tables: true, tablesHeaderId: true,
  };
  for (const base of [
    "C:/Program Files/Foundry Virtual Tabletop/resources/app",
    "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app",
  ]) {
    const entry = path.join(base, "node_modules/showdown/dist/showdown.js");
    if (!fs.existsSync(entry)) continue;
    const showdown = (await import(pathToFileURL(entry).href)).default;
    for (const [k, v] of Object.entries(OPTIONS)) showdown.setOption(k, v);
    return new showdown.Converter();
  }
  return null;
})();

/**
 * Remonte les titres d'une page de `n` niveaux.
 *
 * Dans la source, `# ` sert de séparateur de PAGE : les titres du corps commencent donc
 * forcément à `##`. Or le titre de la page est déjà affiché par Foundry (`title.show`), et
 * la première section du corps doit se lire comme un titre de premier niveau. On remonte
 * donc d'un cran par défaut : `##` → `#`, `###` → `##`. Jamais en dessous de `#`.
 */
function promoteHeadings(text, n) {
  if (!n) return text;
  return text.replace(/^(#{1,6}) /gm, (_, hashes) => `${"#".repeat(Math.max(1, hashes.length - n))} `);
}

/** Clé de page normalisée à partir d'un titre (accents réduits, minuscules, tirets). */
function pageKey(title) {
  return title
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Découpe la source : en-tête `---` (clés `journal`, `id`, `folder`) puis une page par
 * titre de niveau 1.
 */
function parse(src) {
  const meta = {};
  let body = src;
  const header = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (header) {
    for (const line of header[1].split("\n")) {
      const m = line.match(/^(\w+)\s*:\s*(.*)$/);
      if (m) meta[m[1]] = m[2].trim();
    }
    body = src.slice(header[0].length);
  }
  if (!meta.journal) throw new Error("En-tête manquant : il faut au moins `journal:` et `id:`.");
  if (!meta.id) meta.id = pageKey(meta.journal);

  const pages = [];
  const seen = new Map();
  const collisions = [];
  for (const chunk of body.split(/^# (?=\S)/m).slice(1)) {
    const nl = chunk.indexOf("\n");
    const name = (nl < 0 ? chunk : chunk.slice(0, nl)).trim();

    // Deux pages de même titre (« Trésor »…) produiraient le MÊME identifiant, donc un
    // document invalide. On suffixe, et on le signale : un titre répété donne un lien
    // instable (insérer une page avant décale les suffixes) — mieux vaut le renommer.
    let key = pageKey(name);
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n > 1) { key = `${key}-${n}`; collisions.push(name); }

    pages.push({ name, key, content: (nl < 0 ? "" : chunk.slice(nl + 1)).trim() });
  }
  if (!pages.length) throw new Error("Aucune page : chaque page commence par un titre `# `.");
  return { meta, pages, collisions };
}

/**
 * Remplace les `@Page[…]{…}` par les `@UUID[…]` correspondants.
 *
 * Deux formes produites, et le choix entre les deux compte :
 *
 * - **Cible dans le MÊME journal → lien RELATIF `@UUID[.<pageId>]`.** Foundry le résout
 *   contre le document qui le porte (`relativeTo: page` à l'affichage, branche « Relative
 *   Embedded Document » de `_resolveRelativeUuid`) : il devient
 *   `JournalEntry.<idDuPorteur>.JournalEntryPage.<pageId>`, **quel que soit l'id du journal**.
 *   C'est ce qui rend le JSON portable : le même fichier s'importe dans n'importe quelle
 *   entrée, sur n'importe quel serveur, sans épinglage ni `keepId`.
 *   ⚠️ Écrire ici l'id du journal en dur (`JournalEntry.<id>.JournalEntryPage.<pid>`) rend
 *   TOUS les liens de zone dépendants d'un id qui, lui, change dès qu'on recrée l'entrée :
 *   liens rouges garantis sur le second serveur. C'est la panne du 2026-08-14.
 *
 * - **Cible dans un AUTRE journal → lien ABSOLU.** Résolu par la même fonction de hachage (ou
 *   par `keys.json`), d'où la possibilité de viser un journal pas encore créé — mais l'entrée
 *   visée devra bien porter cet id, donc import par la macro (`keepId: true`).
 */
function resolveLinks(text, journalKey, localKeys) {
  const unresolved = [];
  const danglingLocal = [];
  const out = text.replace(/@Page\[([^\]]+)\](\{[^}]*\})?/g, (raw, target, label = "") => {
    // Forme courte `@Page[#clépage]` : page du même journal, sans ancre.
    if (target.startsWith("#")) {
      const key = target.slice(1);
      if (!localKeys.has(key)) danglingLocal.push(`${journalKey}/${key}`);
      return `@UUID[.${idFor(`${journalKey}/${key}`)}]${label}`;
    }

    // Forme longue `@Page[clé/page]`, éventuellement suivie d'une ancre de titre `#ancre`.
    const [pathPart, anchor] = target.split("#");
    const [jk, pk] = pathPart.split("/");
    if (!pk) { unresolved.push(raw); return raw; }
    const frag = anchor ? `#${anchor}` : "";
    const pid = idFor(`${jk}/${pk}`);

    if (jk === journalKey) {
      // Cible dans CE journal mais absente du fichier : soit une faute de frappe, soit une
      // page pas encore écrite. Signalé, mais le lien est produit (il vaudra à la création).
      if (!localKeys.has(pk)) danglingLocal.push(`${jk}/${pk}`);
      return `@UUID[.${pid}${frag}]${label}`;
    }
    return `@UUID[JournalEntry.${journalIdFor(jk)}.JournalEntryPage.${pid}${frag}]${label}`;
  });
  return { out, unresolved, danglingLocal };
}

// ── Programme ─────────────────────────────────────────────────────────────────

const source = process.argv[2];
if (!source || source.startsWith("--")) {
  console.log("usage : node make-journal.mjs <source.md> [--out <dossier>] [--manifest]");
  process.exit(1);
}

const { meta, pages, collisions } = parse(fs.readFileSync(source, "utf8"));
const journalId = journalIdFor(meta.id);
const localKeys = new Set(pages.map((p) => p.key));
// Remontée des titres du corps (cf. promoteHeadings). Mettre `promote: 0` dans l'en-tête
// du fichier source pour conserver les niveaux tels qu'ils sont écrits.
const promote = meta.promote === undefined ? 1 : Number(meta.promote);

if (process.argv.includes("--manifest")) {
  console.log(`JournalEntry « ${meta.journal} »  clé: ${meta.id}`);
  console.log(`  @UUID[JournalEntry.${journalId}]`);
  for (const p of pages) {
    console.log(`  ${p.name}`);
    console.log(`    clé  : ${meta.id}/${p.key}`);
    console.log(`    lien : @Page[${meta.id}/${p.key}]{${p.name}}`);
    console.log(`    uuid : @UUID[JournalEntry.${journalId}.JournalEntryPage.${idFor(`${meta.id}/${p.key}`)}]`);
  }
  process.exit(0);
}

const allUnresolved = [];
const allDangling = [];
const doc = {
  name: meta.journal,
  _id: journalId,
  folder: meta.folder && meta.folder !== "null" ? meta.folder : null,
  pages: pages.map((p, i) => {
    const { out, unresolved, danglingLocal } = resolveLinks(promoteHeadings(p.content, promote), meta.id, localKeys);
    allUnresolved.push(...unresolved);
    allDangling.push(...danglingLocal);
    return {
      name: p.name,
      _id: idFor(`${meta.id}/${p.key}`),
      type: "text",
      title: { show: true, level: 1 },
      // ⚠️ Le markdown va dans `text.markdown`, et SEULEMENT là.
      //
      // `text.content` est le HTML affiché ; le serveur le régénère à partir du markdown
      // (`JournalEntryPage#_preCreate` / `#_preUpdate` → showdown + cleanHTML) dès que
      // `format` vaut 2 — y compris quand l'import remplace en bloc les pages d'un journal.
      // Vérifié sur le monde : le HTML stocké après import porte `<hr>` là où showdown écrit
      // `<hr />`, signature du nettoyage serveur ; c'est donc bien lui qui l'a produit.
      //
      // Ne PAS fournir `content` soi-même : ce serait un doublon figé, qui se désynchronise
      // dès que le MJ retouche la page dans Foundry. Une seule source de vérité, le markdown.
      //
      // Écrire le markdown dans `content` (l'erreur inverse) le fait interpréter comme du
      // HTML : les sauts de ligne sont ignorés et tout arrive en un seul pavé.
      text: {
        format: 2,
        markdown: out,
        // Valeur de départ obligatoire (cf. CONVERTER) ; régénérée par Foundry à la 1re édition.
        ...(CONVERTER ? { content: CONVERTER.makeHtml(out) } : {}),
      },
      sort: (i + 1) * 100000,
      ownership: { default: -1 },
    };
  }),
};

const outDir = arg("out", path.dirname(source));
const outFile = path.join(outDir, `${meta.id}.json`);
fs.writeFileSync(outFile, JSON.stringify(doc, null, 2), "utf8");

console.log(`« ${meta.journal} » — ${doc.pages.length} page(s) → ${outFile}`);
console.log(`  JournalEntry._id = ${journalId}`);
if (collisions.length) {
  console.log(`  ⚠️  titre(s) de page répété(s), identifiant suffixé : ${[...new Set(collisions)].join(", ")}`);
  console.log("      → renomme-les (« Trésor de 2E ») si tu comptes lier ces pages.");
}
if (allDangling.length) {
  console.log(`  ⚠️  ${new Set(allDangling).size} lien(s) vers une page de CE journal absente du fichier :`);
  for (const k of new Set(allDangling)) console.log(`      ${k}`);
}
if (allUnresolved.length) {
  console.log(`  ⚠️  ${allUnresolved.length} lien(s) @Page mal formé(s) : ${[...new Set(allUnresolved)].join(", ")}`);
}
