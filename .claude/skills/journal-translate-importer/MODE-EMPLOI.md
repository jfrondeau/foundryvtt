# Mode d'emploi — éclater un journal Foundry en journaux français

*Écrit pour toi dans six mois. Tout est vérifié sur Foundry v14.365 / dnd5e 5.3.3, monde
« Hoard of the Dragon Queen » (`worlds/test`).*

## L'objectif

Le monde contient un gros `JournalEntry` importé (« Hoard of the Dragon Queen »), **une page
par chapitre**. On veut à la place **un journal par lieu / niveau**, en français, avec **une
page par zone**, où les créatures, objets et zones sont des liens cliquables qui marchent.

## Les outils

Tout est dans `.claude/skills/journal-translate-importer/` :

| Fichier | Rôle |
|---|---|
| `scripts/world-index.mjs` | index des UUID du monde · recherche · **vérification des liens** (dans le `.md` **et** dans le monde) · épinglage |
| `scripts/page-to-markdown.mjs` | page existante → markdown découpé, ancres réparées |
| `scripts/make-journal.mjs` | markdown → JSON importable |
| `scripts/import-macro.js` | macro Foundry, pour importer plusieurs journaux d'un coup |
| `world-index.jsonl` | l'index (régénérable, une ligne par document) |
| `keys.json` | clé de journal → identifiant Foundry réel |
| `out/` | les fichiers produits |

Ils lisent la base du monde **en lecture seule**, avec le `classic-level` livré par Foundry.
Foundry peut rester ouvert : les scripts recopient la base et sautent le fichier `LOCK`.

---

## La recette, dans l'ordre

### 0. Rafraîchir l'index

```bash
cd .claude/skills/journal-translate-importer
node scripts/world-index.mjs --build
```

À refaire dès que le monde a changé. C'est instantané et sans risque.

### 1. Extraire et découper la page source

```bash
node scripts/world-index.mjs --find "Castle Naerytar" --kind JournalEntryPage   # trouver l'UUID

node scripts/page-to-markdown.mjs \
  --page "JournalEntry.6ygYY5JhXmGbtVPO.JournalEntryPage.0000000000000006" \
  --journal-key "ch6-chateau-naerytar" \
  --title "6. Château Naerytar" \
  --out out/ch6.md
```

Produit un `.md` où **un titre `#` = une page**. Réécrit au passage tous les liens internes
en `@Page[…]` et **répare les ancres périmées** (28 sur le chapitre 6 : la page avait été
traduite, ses ancres étaient restées en anglais). Dégrade « Trésor » en gras
(`--inline-headings` pour changer la liste).

### 2. Réparer les liens de créatures

Les UUID d'acteurs hérités viennent souvent d'un autre monde. Vérifier :

```bash
node scripts/world-index.mjs --check out/ch6.md --journal 6ygYY5JhXmGbtVPO
```

Chaque `DOCUMENT INTROUVABLE` se résout en cherchant la créature **par son nom anglais**
(le monde est peuplé de statblocs anglais même en campagne française) :

```bash
node scripts/world-index.mjs --find "bullywug" --kind Actor
```

puis remplacer l'ancien UUID par le nouveau dans le `.md`. Sur le chapitre 6 : 26 acteurs,
120 liens. Les correspondances FR → EN sont dans `glossaire.md`.

Relancer `--check` jusqu'à **0 problème**.

### 3. Corriger les jets

Le contenu importé a tendance à écrire **tous** les jets en `[[/save]]`, y compris les tests
de compétence. Repère :

```bash
grep -o "\[\[/save[^]]*\]\][^.]\{0,60\}" out/ch6.md
```

Un nom de compétence à côté ⇒ c'est un **test** : `[[/check ability=wis skill=prc dc=20]]`.
Un crochetage aux outils de voleur ⇒ `[[/check tool=thief dc=15]]`. Voir `reference.md` pour
la syntaxe exacte et les clés de compétences (attention : `per` = Persuasion,
`prc` = Perception).

### 4. Épingler le journal de destination — *seulement si d'autres journaux le citent*

Les liens **entre zones d'un même journal** sortent en forme relative : ils se moquent de l'id
du journal, il n'y a rien à épingler. L'épinglage ne sert qu'aux liens **venus d'un autre
journal** (`@Page[ch7-pavillon/…]` écrit depuis le chapitre 6, par exemple).

Dans ce cas seulement : créer le journal vide dans Foundry, puis

```bash
node scripts/world-index.mjs --build
node scripts/world-index.mjs --pin "6. Château Naerytar" --key ch6-chateau-naerytar
```

**À refaire chaque fois que tu supprimes et recrées ce journal** : son identifiant change, et
les liens entrants pré-calculés visent l'ancien. Le script prévient quand il remplace une
valeur. Et sur un **second serveur**, l'id ne sera pas le même : les liens inter-journaux n'y
tiennent que si l'import passe par la macro (`keepId: true`), pas par le clic droit.

### 5. Générer et importer

```bash
node scripts/make-journal.mjs out/ch6.md --out out
```

Puis dans Foundry : **clic droit sur le journal → « Importer des données »** → choisir
`out/ch6-chateau-naerytar.json`. Le journal de destination peut être une entrée vide créée à
la main, avec n'importe quel id : les liens de zone n'en dépendent pas.

**Sur un autre serveur**, le même fichier suffit — recopier le `.json`, créer une entrée vide,
importer. Rien à régénérer, rien à réépingler. (Ce qui doit exister là-bas, ce sont les
**cibles absolues** : les acteurs, les objets et les journaux cités. `--check-world` sur ce
monde le dit.)

### 6. Contrôler

```bash
node scripts/world-index.mjs --build
node scripts/world-index.mjs --check-world "^6\. Château Naerytar$"
```

⚠️ **`--check` ne prouve rien après un import.** Il ne lit que le `.md` de travail : un fichier
parfait n'empêche pas le journal affiché à la table d'être cassé (import pas refait, page
retouchée à la main dans Foundry, journal hérité qui n'a jamais eu de `.md`). C'est
**`--check-world`** qui fait foi — il relit les pages du monde, résout les UUID absolus *et*
relatifs, et compare chaque ancre aux titres réellement présents dans la page.

Sans motif, il balaie **tous** les journaux du monde. Les journaux anglais d'origine en
sortent couverts d'erreurs — c'est attendu tant que la bascule n'est pas finie ; filtrer sur
le journal en cours pour lire quelque chose d'utile.

---

## Ce qu'il faut savoir avant de toucher à quoi que ce soit

**Les identifiants sont dérivés des clés, pas tirés au hasard.** `ch6-chateau-naerytar/
rez-de-chaussee` donne toujours le même `_id`. C'est ce qui permet d'écrire un lien vers un
journal **pas encore créé**. Corollaire : **une clé se fige, elle ne se renomme jamais** —
la changer casse tous les liens entrants. Le titre affiché, lui, se change librement.

**Deux formes de lien, et elles ne coûtent pas la même chose.** Un lien vers une page du
**même** journal sort en **relatif** (`@UUID[.<pageId>]`) : Foundry le résout contre le
document qui le porte, donc il vaut quel que soit l'id de l'entrée — c'est ce qui rend le
`.json` portable d'un serveur à l'autre. Un lien vers un **autre** journal porte l'id de sa
cible en dur : il exige que l'entrée visée porte bien cet id, donc la macro d'import.
Symptôme d'un id qui ne correspond pas : le lien s'affiche **en rouge**, avec une icône de
chaîne brisée.

**Les ancres viennent du texte du titre.** Traduire un titre change son ancre et tue tous les
liens qui le visaient. `--check` les retrouve.

**Les niveaux de titre écrits ≠ rendus.** Dans le `.md`, `#` sert au découpage en pages ; les
titres du corps commencent à `##` et sont remontés d'un cran à la génération. `promote: 0`
dans l'en-tête pour désactiver.

**`text.markdown` et `text.content` sont deux champs.** Le fichier d'import doit porter **les
deux** : à l'import en bloc, Foundry ne régénère pas le HTML. Une fois la page dans le monde,
toute édition régénère `content` depuis `markdown` — le `content` livré n'est qu'un point de
départ. `make-journal.mjs` s'en occupe, ne le contourne pas.

**Réimporter écrase.** Le `.md` est la source de vérité. Une retouche faite dans Foundry vit
dans `text.markdown` de la page et disparaît à la régénération suivante. (Un `--from-world`
qui remonterait ces retouches dans le `.md` reste à écrire.)

---

## Symptôme → cause

| Ce que tu vois | Ce que c'est |
|---|---|
| Un seul pavé de texte, aucun formatage | le markdown a été mis dans `text.content` au lieu de `text.markdown` |
| `\##` devant les titres en rééditant | même cause : l'éditeur reconvertit un faux HTML |
| Pages importées avec le titre mais **vides** | `content` absent du fichier d'import |
| Un lien de zone ne va nulle part | ancre périmée (titre traduit) → `--check-world` |
| Un lien de créature ne va nulle part | UUID venu d'un autre monde → `--find` par le nom anglais |
| `--check` dit « 0 problème » mais le lien casse en jeu | tu contrôles le `.md`, pas le monde → `--check-world` ; souvent le journal ouvert n'est pas celui qu'on croit (l'ancien anglais, pas le nouveau) |
| **Les liens de zone en rouge (chaîne brisée)**, surtout après import sur un autre serveur | le lien portait l'id du journal, et l'entrée de destination en a un autre → régénérer avec `make-journal.mjs` (liens intra-journal en relatif) et réimporter |
| Tous les liens internes cassés d'un coup | le journal a été recréé → `--pin` puis régénérer |
| « La barre reste en attente d'un jet » | sans rapport : module Ready Set Roll à désactiver |

---

## L'état d'avancement

- ✅ **Chapitre 6 — Château Naerytar** : 12 pages, 70 zones, 147 liens valides, importé.
- ⬜ Chapitres 1 à 5, 7, 8 : à faire, même recette.
- ⬜ Objectif final : supprimer le journal anglais d'origine une fois tout basculé.
