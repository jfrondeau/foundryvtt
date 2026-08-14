#!/usr/bin/env node
/**
 * Page de journal existante → source markdown prête pour `make-journal.mjs`.
 *
 * Sert à ÉCLATER un gros journal importé (une page par chapitre) en plusieurs journaux à
 * pages fines, sans repasser par le PDF : on relit la page dans la base du monde, on la
 * convertit en markdown, on la découpe, et on **réécrit les liens internes** pour qu'ils
 * visent la nouvelle structure.
 *
 * Trois transformations, dans cet ordre :
 *
 *  1. **Découpe** — un titre de niveau `--level` (1 par défaut) démarre une page ; les
 *     titres inférieurs descendent d'un cran (h2 → `##`) à l'intérieur de la page.
 *  2. **Réparation des ancres** — un lien `@UUID[.<pid>#<ancre>]` de la page d'origine visait
 *     une ancre de CETTE page. Après découpe, la cible est sur une AUTRE page : le lien est
 *     réécrit en `@Page[<journal>/<page>#<ancre>]`. Les ancres restées en anglais alors que
 *     le titre a été traduit sont retrouvées via l'attribut `data-roll-name-ancestor` du
 *     contenu 5e.tools, qui conserve le titre original.
 *  3. **Conversion** — HTML → markdown, en laissant intacts les enrichers `[[/…]]`, les
 *     `@UUID[…]` et les `&Reference[…]` (l'entité `&amp;` est redécodée).
 *
 * Usage :
 *   node page-to-markdown.mjs --page <JournalEntry.x.JournalEntryPage.y> \
 *        --journal-key <clé> --title "<titre du nouveau journal>" [--level 1] [--out <fichier>]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const FOUNDRY_APPS = [
  "C:/Program Files/Foundry Virtual Tabletop/resources/app",
  "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app",
];
const DEFAULT_WORLD = `${process.env.LOCALAPPDATA?.replace(/\\/g, "/") ?? ""}/FoundryVTT/Data/worlds/test`;

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
}

/** Slug d'ancre, règle exacte de Foundry (`slugifyHeading`). */
function slugifyHeading(text) {
  return text
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .trim().toLowerCase()
    .replace(/[\s-]+/g, "-")
    .replace(/["']/g, "")
    .substring(0, 64);
}

/** Clé de page (identifiants stables de `make-journal.mjs`). */
function pageKey(title) {
  return title
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Décode les entités HTML rencontrées dans ce contenu. */
function decode(s) {
  return s
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&mdash;/g, "—").replace(/&ndash;/g, "–").replace(/&hellip;/g, "…");
}

/** Texte brut d'un fragment HTML (pour les titres). */
function plain(html) {
  return decode(html.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

// ── Lecture de la page dans le monde ──────────────────────────────────────────

async function readPage(uuid, world) {
  const m = uuid.match(/^JournalEntry\.([^.]+)\.JournalEntryPage\.([^.#]+)$/);
  if (!m) throw new Error("--page attend « JournalEntry.<id>.JournalEntryPage.<id> »");

  let ClassicLevel;
  for (const base of FOUNDRY_APPS) {
    const entry = path.join(base, "node_modules/classic-level/index.js");
    if (fs.existsSync(entry)) { ClassicLevel = (await import(pathToFileURL(entry).href)).ClassicLevel; break; }
  }
  if (!ClassicLevel) throw new Error("classic-level introuvable (installation Foundry).");

  const dir = path.join(world, "data", "journal");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fvtt-page-"));
  for (const f of fs.readdirSync(dir)) if (f !== "LOCK") fs.copyFileSync(path.join(dir, f), path.join(tmp, f));

  const db = new ClassicLevel(tmp, { valueEncoding: "json", createIfMissing: false });
  const page = await db.get(`!journal.pages!${m[1]}.${m[2]}`);
  await db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!page) throw new Error("page introuvable dans ce monde");
  return { page, journalId: m[1], pageId: m[2] };
}

// ── Analyse de la structure ───────────────────────────────────────────────────

/**
 * Relève tous les titres : niveau, texte français, titre ANGLAIS d'origine (attribut
 * `data-roll-name-ancestor` du bloc englobant), et page de destination après découpe.
 */
function outline(html, level) {
  const heads = [];
  const re = /(?:data-roll-name-ancestor="([^"]*)"[\s\S]{0,400}?)?<h([1-6])[^>]*>([\s\S]*?)<\/h\2>/gi;
  for (const m of html.matchAll(re)) {
    heads.push({ en: m[1] ? decode(m[1]) : null, level: Number(m[2]), fr: plain(m[3]), index: m.index });
  }
  let current = null;
  for (const h of heads) {
    if (h.level <= level) current = pageKey(h.fr);
    h.page = current;
  }
  return heads;
}

// ── Conversion HTML → markdown ────────────────────────────────────────────────

function toMarkdown(html, level, inline) {
  let s = html;

  // Tableaux d'abord (leur contenu ne doit pas être traité comme des paragraphes).
  s = s.replace(/<table[\s\S]*?<\/table>/gi, (tbl) => {
    const rows = [...tbl.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) =>
      [...r[1].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => plain(c[1])));
    if (!rows.length) return "";
    const head = rows[0];
    const body = rows.slice(1).filter((r) => r.length);
    return "\n\n" + [
      `| ${head.join(" | ")} |`,
      `|${head.map(() => "---").join("|")}|`,
      ...body.map((r) => `| ${r.join(" | ")} |`),
    ].join("\n") + "\n\n";
  });

  // Titres : le niveau de découpe devient `#`, les suivants descendent d'autant.
  // Les titres listés dans `inline` ne deviennent PAS des titres : ce sont des étiquettes
  // génériques et répétées (« Trésor »), qui encombreraient la table des matières de la page
  // et ne peuvent pas servir de cible de lien (même texte partout). Rendues en gras.
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, lvl, inner) => {
    const text = plain(inner);
    if (inline.has(text.toLowerCase())) return `\n\n**${text}**\n\n`;
    const depth = Math.max(1, Number(lvl) - level + 1);
    return `\n\n${"#".repeat(depth)} ${text}\n\n`;
  });

  s = s.replace(/<img[^>]*src="([^"]*)"[^>]*>/gi, (_, src) => `\n\n![](${src})\n\n`);
  s = s.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, txt) => `[${plain(txt)}](${href})`);
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${inner.trim()}`);
  s = s.replace(/<\/?(ul|ol)[^>]*>/gi, "\n\n");
  s = s.replace(/<hr[^>]*>/gi, "\n\n---\n\n");
  s = s.replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, (_, __, t) => `**${t.trim()}**`);
  s = s.replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, (_, __, t) => `*${t.trim()}*`);
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/p>/gi, "\n\n");
  s = s.replace(/<[^>]+>/g, ""); // div, span, p ouvrants… : enveloppes sans valeur

  return decode(s)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ── Réécriture des liens internes ─────────────────────────────────────────────

/**
 * Réécrit les `@UUID[.<pid>#<ancre>]` (et la forme absolue vers la même page) en `@Page[…]`
 * visant la nouvelle page qui porte cette ancre. Retourne aussi les cas non résolus.
 */
function rewriteLinks(md, { heads, journalKey, pageId, journalId }) {
  const byAnchor = new Map();
  for (const h of heads) {
    byAnchor.set(slugifyHeading(h.fr), h);              // ancre actuelle (titre traduit)
    if (h.en) byAnchor.set(slugifyHeading(h.en), h);    // ancre d'origine (titre anglais)
  }

  const repaired = [];
  const unresolved = [];
  const selfRefs = new RegExp(
    `@UUID\\[(?:\\.${pageId}|JournalEntry\\.${journalId}\\.JournalEntryPage\\.${pageId})#([^\\]]+)\\](\\{[^}]*\\})?`,
    "g",
  );

  const out = md.replace(selfRefs, (raw, anchor, label = "") => {
    const h = byAnchor.get(anchor);
    if (!h) { unresolved.push(raw); return raw; }
    const frAnchor = slugifyHeading(h.fr);
    if (anchor !== frAnchor) repaired.push(`#${anchor} → #${frAnchor}`);
    // Cible = titre de la page elle-même : inutile de pointer une ancre.
    const target = pageKey(h.fr) === h.page ? `${journalKey}/${h.page}` : `${journalKey}/${h.page}#${frAnchor}`;
    return `@Page[${target}]${label}`;
  });

  return { out, repaired, unresolved };
}

// ── Programme ─────────────────────────────────────────────────────────────────

const uuid = arg("page");
const journalKey = arg("journal-key");
const title = arg("title");
const level = Number(arg("level", "1"));
// Titres à dégrader en gras plutôt qu en titre (étiquettes génériques répétées).
const inlineHeadings = new Set(
  (arg("inline-headings", "Trésor")).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean),
);
if (!uuid || !journalKey || !title) {
  console.log('usage : node page-to-markdown.mjs --page <uuid> --journal-key <clé> --title "<titre>" [--level 1]');
  process.exit(1);
}

const { page, journalId, pageId } = await readPage(uuid, arg("world", DEFAULT_WORLD).replace(/\\/g, "/"));
const html = page.text.content;
const heads = outline(html, level);
const md = toMarkdown(html, level, inlineHeadings);
const { out, repaired, unresolved } = rewriteLinks(md, { heads, journalKey, pageId, journalId });

const outFile = arg("out", path.join(HERE, "..", `${journalKey}.md`));
fs.writeFileSync(outFile, `---\njournal: ${title}\nid: ${journalKey}\n---\n\n${out}\n`, "utf8");

const pages = heads.filter((h) => h.level <= level);
console.log(`« ${page.name} » → ${outFile}`);
console.log(`  ${pages.length} page(s) : ${pages.map((h) => h.fr).join(" · ")}`);
console.log(`  ${repaired.length} ancre(s) périmée(s) réparée(s)`);
for (const r of [...new Set(repaired)].slice(0, 12)) console.log(`      ${r}`);
if (unresolved.length) {
  console.log(`  ⚠️  ${unresolved.length} lien(s) interne(s) non résolu(s) :`);
  for (const u of [...new Set(unresolved)]) console.log(`      ${u}`);
}
