#!/usr/bin/env node
/**
 * Index des UUID d'un monde Foundry VTT — construction et recherche.
 *
 * Foundry v11+ range chaque collection d'un monde dans une base LevelDB
 * (`<monde>/data/actors`, `/items`, `/journal`…). Ce script les ouvre en lecture avec le
 * `classic-level` livré par Foundry lui-même, et en extrait un index plat
 * `world-index.jsonl` — une ligne JSON par document :
 *
 *   {"n":"Bullywug","u":"Actor.wfQmyrDlIhIV5dyO","k":"Actor","t":"npc"}
 *
 * Le format JSONL est voulu : il se cherche au `grep` sans charger l'index entier.
 * Les pages de journal portent en plus leurs ancres de titre (`a`), pour pouvoir lier une
 * SECTION précise d'une page : @UUID[JournalEntry.<id>.JournalEntryPage.<pid>#<ancre>].
 *
 * ⚠️ LevelDB pose un verrou exclusif : si Foundry tourne, l'ouverture échoue. Le script
 * recopie alors la base dans un dossier temporaire et lit la copie (le monde n'est jamais
 * modifié — aucune écriture n'est faite, dans un cas comme dans l'autre).
 *
 * Usage :
 *   node world-index.mjs --build [--world <chemin>] [--out <fichier>]
 *   node world-index.mjs --find "grenouillard|bullywug" [--kind Actor] [--index <fichier>]
 *   node world-index.mjs --check <fichier.md> [--journal <journalId>]
 *   node world-index.mjs --check-world ["motif de journal"]
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** Emplacements probables du `classic-level` embarqué dans l'application Foundry. */
const FOUNDRY_APPS = [
  "C:/Program Files/Foundry Virtual Tabletop/resources/app",
  "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app",
  `${os.homedir()}/foundryvtt`,
];

/** Monde par défaut (userdata local de cette machine). */
const DEFAULT_WORLD = `${process.env.LOCALAPPDATA?.replace(/\\/g, "/") ?? ""}/FoundryVTT/Data/worlds/test`;

/** Collections indexées : dossier LevelDB → type de document (préfixe d'UUID). */
const COLLECTIONS = [
  { dir: "actors", kind: "Actor" },
  { dir: "items", kind: "Item" },
  { dir: "journal", kind: "JournalEntry" },
  { dir: "scenes", kind: "Scene" },
  { dir: "tables", kind: "RollTable" },
  { dir: "macros", kind: "Macro" },
];

// ── Utilitaires ───────────────────────────────────────────────────────────────

/** Lit un argument nommé de la ligne de commande. */
function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--")
    ? process.argv[i + 1]
    : fallback;
}

/** Charge le module `classic-level` fourni par l'installation Foundry. */
async function loadClassicLevel() {
  const explicit = arg("foundry-app");
  for (const base of [explicit, ...FOUNDRY_APPS].filter(Boolean)) {
    const entry = path.join(base, "node_modules/classic-level/index.js");
    if (fs.existsSync(entry)) return (await import(pathToFileURL(entry).href)).ClassicLevel;
  }
  throw new Error(
    "classic-level introuvable. Passe le chemin de l'app Foundry avec --foundry-app <dossier resources/app>.",
  );
}

/**
 * Ouvre une base LevelDB en lecture. Si elle est verrouillée (Foundry ouvert), recopie la
 * base dans un dossier temporaire et ouvre la copie.
 *
 * ⚠️ La copie doit IGNORER le fichier `LOCK`, que le processus Foundry tient ouvert : le
 * copier échoue (EPIPE / fichier utilisé par un autre processus). LevelDB le recrée à
 * l'ouverture. On ne copie donc que les fichiers de données (`CURRENT`, `MANIFEST-*`,
 * `*.ldb`, `*.log`) — instantané cohérent tant que Foundry n'écrit pas pendant la copie.
 */
async function openDb(ClassicLevel, dir) {
  const opts = { valueEncoding: "json", createIfMissing: false };
  try {
    const db = new ClassicLevel(dir, opts);
    await db.open();
    return { db, copied: null };
  } catch {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fvtt-idx-"));
    for (const f of fs.readdirSync(dir)) {
      if (f === "LOCK") continue;
      fs.copyFileSync(path.join(dir, f), path.join(tmp, f));
    }
    const db = new ClassicLevel(tmp, opts);
    await db.open();
    return { db, copied: tmp };
  }
}

/**
 * Reproduit `String#slugify` de Foundry (non strict) puis `slugifyHeading` : diacritiques
 * réduits, minuscules, espaces et tirets fusionnés en « - », guillemets retirés, 64 car. max.
 * C'est la règle exacte qui produit `#2g.-upper-barracks` à partir de « 2G. Upper Barracks ».
 */
function slugifyHeading(text) {
  return text
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // diacritiques (≈ CHAR_MAP de Foundry)
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "-")
    .replace(/["']/g, "")
    .substring(0, 64);
}

/** Extrait les titres (h1–h4) d'un contenu HTML de page, avec leur ancre Foundry. */
function headingsOf(html) {
  const out = [];
  for (const m of html.matchAll(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const text = m[2].replace(/<[^>]+>/g, "").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
    if (text) out.push({ t: text, s: slugifyHeading(text) });
  }
  return out;
}

// ── Construction de l'index ───────────────────────────────────────────────────

async function build() {
  const world = (arg("world", DEFAULT_WORLD)).replace(/\\/g, "/");
  const out = arg("out", path.join(HERE, "..", "world-index.jsonl"));
  const ClassicLevel = await loadClassicLevel();

  const manifest = JSON.parse(fs.readFileSync(path.join(world, "world.json"), "utf8"));
  const lines = [];
  let pages = 0;

  for (const { dir, kind } of COLLECTIONS) {
    const dbPath = path.join(world, "data", dir);
    if (!fs.existsSync(dbPath)) continue;
    const { db, copied } = await openDb(ClassicLevel, dbPath);

    // Pages de journal : clé « !journal.pages!<journalId>.<pageId> ». On les collecte à part
    // pour leur donner l'UUID composé et leurs ancres de titre.
    const journalNames = new Map();
    const pageRows = [];

    for await (const [key, doc] of db.iterator()) {
      const parts = key.split("!");
      const seg = parts[1];
      const id = parts[2];
      if (!doc?.name) continue;

      if (seg === "journal.pages") {
        const [journalId, pageId] = id.split(".");
        pageRows.push({
          n: doc.name,
          u: `JournalEntry.${journalId}.JournalEntryPage.${pageId}`,
          k: "JournalEntryPage",
          j: journalId,
          a: doc.text?.content ? headingsOf(doc.text.content) : [],
        });
        continue;
      }
      if (seg.includes(".")) continue; // autres documents embarqués : hors index

      if (kind === "JournalEntry") journalNames.set(id, doc.name);
      const row = { n: doc.name, u: `${kind}.${id}`, k: kind };
      if (doc.type) row.t = doc.type;
      lines.push(JSON.stringify(row));
    }

    for (const p of pageRows) {
      p.jn = journalNames.get(p.j) ?? null; // nom du journal parent, pour désambiguïser
      delete p.j;
      if (!p.a.length) delete p.a;
      lines.push(JSON.stringify(p));
      pages++;
    }

    await db.close();
    if (copied) fs.rmSync(copied, { recursive: true, force: true });
  }

  const header = JSON.stringify({
    _index: manifest.title,
    world: path.basename(world),
    system: `${manifest.system} ${manifest.systemVersion}`,
    core: manifest.coreVersion,
    count: lines.length,
  });
  fs.writeFileSync(out, [header, ...lines].join("\n") + "\n", "utf8");
  console.log(`${lines.length} documents (dont ${pages} pages de journal) → ${out}`);
}

// ── Recherche ─────────────────────────────────────────────────────────────────

function find() {
  const index = arg("index", path.join(HERE, "..", "world-index.jsonl"));
  const kind = arg("kind");
  const pattern = new RegExp(arg("find") ?? process.argv[process.argv.indexOf("--find") + 1] ?? ".", "i");
  const limit = Number(arg("limit", "25"));

  let shown = 0;
  for (const line of fs.readFileSync(index, "utf8").split("\n")) {
    if (!line || line.includes('"_index"')) continue;
    const row = JSON.parse(line);
    if (kind && row.k !== kind) continue;
    if (!pattern.test(row.n)) continue;
    if (shown++ >= limit) { console.log("… (tronqué, affine avec --kind ou un motif plus précis)"); break; }
    const anchors = row.a ? `  [${row.a.length} ancres]` : "";
    console.log(`${row.k.padEnd(17)} ${row.n}  →  @UUID[${row.u}]${anchors}`);
  }
  if (!shown) console.log("aucun résultat");
}

// ── Vérification des liens d'un texte ─────────────────────────────────────────

/** Charge l'index en mémoire, indexé par UUID et par nom. */
function loadIndex(file) {
  const byUuid = new Map();
  const byName = new Map();
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line || line.includes('"_index"')) continue;
    const row = JSON.parse(line);
    byUuid.set(row.u, row);
    const k = row.n.toLowerCase();
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(row);
  }
  return { byUuid, byName };
}

/**
 * Relève tous les liens de document d'un texte, sous leurs DEUX formes :
 *  - la forme brute `@UUID[cible#ancre]{libellé}`, telle qu'on l'écrit dans le markdown ;
 *  - la forme enrichie `<a data-uuid="…" data-hash="…">`, telle que l'éditeur ProseMirror
 *    de Foundry la laisse dans `text.content` dès que le MJ retouche une page à la main.
 *
 * Ne relever que la première laisserait passer sans un mot toutes les pages éditées en jeu.
 */
function linksOf(text) {
  const out = [];
  for (const m of text.matchAll(/@UUID\[([^\]]+)\](?:\{([^}]*)\})?/g)) {
    const [pathPart, anchor] = m[1].split("#");
    out.push({ raw: m[0], pathPart, anchor, label: m[2] ?? "" });
  }
  for (const m of text.matchAll(/<a\s[^>]*data-uuid="([^"]+)"[^>]*>/gi)) {
    const anchor = /data-hash="([^"]*)"/i.exec(m[0])?.[1] || undefined;
    const [pathPart, inline] = m[1].split("#");
    out.push({ raw: m[0].slice(0, 120), pathPart, anchor: anchor ?? inline, label: "" });
  }
  return out;
}

/**
 * Contrôle une liste de liens contre l'index : document existant ? ancre de titre existante ?
 * Les références RELATIVES (`.<pageId>#<ancre>`) sont résolues dans `journalId`.
 *
 * C'est le garde-fou du skill : un UUID recopié d'un autre monde, ou une ancre devenue
 * caduque parce que le titre a été traduit, casse silencieusement à l'affichage.
 */
function checkLinks(text, byUuid, journalId) {
  let ok = 0;
  const problems = [];

  for (const { raw, pathPart, anchor, label } of linksOf(text)) {
    if (pathPart.startsWith("Compendium.")) { ok++; continue; } // hors index (packs)

    // Référence relative « .<pageId> » : page du journal courant.
    const uuid = pathPart.startsWith(".")
      ? (journalId ? `JournalEntry.${journalId}.JournalEntryPage.${pathPart.slice(1)}` : null)
      : pathPart;

    if (!uuid) { problems.push(`${raw} → lien relatif : relance avec --journal <id> pour le vérifier`); continue; }

    const row = byUuid.get(uuid);
    if (!row) { problems.push(`${raw} → DOCUMENT INTROUVABLE dans ce monde${label ? ` (libellé « ${label} »)` : ""}`); continue; }
    if (!anchor) { ok++; continue; }

    const anchors = row.a ?? [];
    if (anchors.some((h) => h.s === anchor)) { ok++; continue; }

    // Ancre caduque : propose les titres les plus proches (préfixe de zone « 2g. », mots communs).
    const head = anchor.split("-")[0];
    const near = anchors.filter((h) => h.s.startsWith(head)).slice(0, 3).map((h) => `#${h.s}`);
    problems.push(
      `${raw} → ANCRE INTROUVABLE « #${anchor} » dans « ${row.n} »` +
      (near.length ? ` — candidats : ${near.join(" · ")}` : " — aucun titre proche"),
    );
  }
  return { ok, problems };
}

/** Contrôle les liens d'un fichier texte (le `.md` de travail). */
function check() {
  const file = arg("check");
  const index = arg("index", path.join(HERE, "..", "world-index.jsonl"));
  const { byUuid } = loadIndex(index);
  const { ok, problems } = checkLinks(fs.readFileSync(file, "utf8"), byUuid, arg("journal"));

  console.log(`${ok} lien(s) valide(s), ${problems.length} problème(s)`);
  for (const p of problems) console.log("  ⚠️  " + p);
}

/**
 * Contrôle les liens tels qu'ils sont RÉELLEMENT DANS LE MONDE, page par page.
 *
 * `--check` ne voit que le `.md` de travail : il déclare bon un fichier parfait alors que le
 * journal affiché à la table, lui, est cassé. Trois écarts qu'il ne peut pas voir — un import
 * plus fait depuis la dernière retouche du `.md`, une page éditée à la main dans Foundry, et
 * surtout les journaux hérités qui n'ont jamais eu de `.md`. C'est la vérification qui fait
 * foi ; l'autre n'est qu'un contrôle avant import.
 *
 *   node world-index.mjs --check-world                 # tout le monde
 *   node world-index.mjs --check-world "Naerytar"      # journaux dont le nom matche
 */
async function checkWorld() {
  const world = arg("world", DEFAULT_WORLD).replace(/\\/g, "/");
  const index = arg("index", path.join(HERE, "..", "world-index.jsonl"));
  const pattern = arg("check-world");
  const rx = pattern ? new RegExp(pattern, "i") : null;
  const { byUuid } = loadIndex(index);

  const ClassicLevel = await loadClassicLevel();
  const { db, copied } = await openDb(ClassicLevel, path.join(world, "data", "journal"));
  const journalNames = new Map();
  const pages = [];
  for await (const [key, doc] of db.iterator()) {
    const parts = key.split("!");
    if (parts[1] === "journal") journalNames.set(parts[2], doc?.name ?? "?");
    else if (parts[1] === "journal.pages") {
      const [jid, pid] = parts[2].split(".");
      pages.push({ jid, pid, n: doc?.name ?? "?", c: doc?.text?.content ?? "" });
    }
  }
  await db.close();
  if (copied) fs.rmSync(copied, { recursive: true, force: true });

  let ok = 0;
  let bad = 0;
  for (const p of pages.sort((a, b) => a.jid.localeCompare(b.jid))) {
    const jn = journalNames.get(p.jid) ?? p.jid;
    if (rx && !rx.test(jn) && !rx.test(p.n)) continue;
    const r = checkLinks(p.c, byUuid, p.jid);
    ok += r.ok;
    if (!r.problems.length) continue;
    bad += r.problems.length;
    console.log(`\n▸ ${jn} / ${p.n}   (JournalEntry.${p.jid}.JournalEntryPage.${p.pid})`);
    for (const s of r.problems) console.log("  ⚠️  " + s);
  }
  console.log(`\n${ok} lien(s) valide(s), ${bad} problème(s)` + (rx ? ` — filtre « ${pattern} »` : ""));
}

// ── Épinglage d'un journal existant ───────────────────────────────────────────

/**
 * Associe une clé de journal à l'identifiant RÉEL d'un journal du monde, dans `keys.json`.
 *
 * Nécessaire parce que l'import manuel conserve l'`_id` de l'entrée de destination : si le
 * MJ supprime puis recrée son journal, l'identifiant change et tous les liens croisés
 * pré-calculés visent un document disparu. Réépingler puis régénérer les répare.
 *
 *   node world-index.mjs --pin "6. Château Naerytar" --key ch6-chateau-naerytar
 */
function pin() {
  const name = arg("pin");
  const key = arg("key");
  if (!key) return console.log('usage : --pin "<nom du journal>" --key <clé>');

  const index = arg("index", path.join(HERE, "..", "world-index.jsonl"));
  const matches = fs.readFileSync(index, "utf8").split("\n")
    .filter((l) => l && !l.includes('"_index"')).map((l) => JSON.parse(l))
    .filter((r) => r.k === "JournalEntry" && r.n === name);

  if (!matches.length) return console.log(`aucun journal nommé « ${name} » — reconstruis l'index (--build) ?`);
  if (matches.length > 1) return console.log(`${matches.length} journaux portent ce nom : épingle à la main`);

  const file = path.join(HERE, "..", "keys.json");
  let registry = {};
  try { registry = JSON.parse(fs.readFileSync(file, "utf8")); } catch { /* premier épinglage */ }
  const id = matches[0].u.split(".")[1];
  const previous = registry[key];
  registry[key] = id;
  fs.writeFileSync(file, `${JSON.stringify(registry, null, 2)}\n`, "utf8");

  console.log(`${key} → ${id}` + (previous && previous !== id ? `  (remplace ${previous})` : ""));
  if (previous && previous !== id) console.log("  ⚠️  régénère les journaux : les liens visaient l'ancien identifiant.");
}

// ── Point d'entrée ────────────────────────────────────────────────────────────

if (process.argv.includes("--pin")) pin();
else if (process.argv.includes("--build")) await build();
else if (process.argv.includes("--find")) find();
else if (process.argv.includes("--check-world")) await checkWorld();
else if (process.argv.includes("--check")) check();
else console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 22).join("\n"));
