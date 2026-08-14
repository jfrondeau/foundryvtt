---
name: journal-translate-importer
description: Prépare du texte de quête, de module ou d'aventure D&D / TTRPG pour une entrée de journal Foundry VTT — traduction anglais → français, structuration en pages, conversion des jets écrits en toutes lettres en enrichers cliquables ([[/check]], [[/save]], [[/damage]]), et liaison des créatures, objets et zones aux VRAIS @UUID du monde du MJ (index construit depuis la base du monde, liens et ancres de titre vérifiés). Se déclenche quand le MJ demande de traduire, franciser, structurer, enrichir ou importer un texte de quête, une description de lieu, un texte d'ambiance (« read-aloud », « boxed text »), une section de module, quand il colle du texte destiné à une entrée de journal Foundry VTT, ou quand il demande de vérifier / réparer des liens @UUID.
---

# Texte de module → entrée de journal Foundry VTT

Ce skill **transporte** un passage de module vers une entrée de journal exploitable à la table : français, structuré en pages, jets cliquables, liens vivants vers les acteurs / objets / zones du monde du MJ.

Il ne réécrit pas le module, ne l'améliore pas, ne le résume pas.

Trois familles de travail, souvent enchaînées :

1. **Traduire** — anglais → français, mécanique intacte ;
2. **Structurer** — un pavé collé → pages, titres, blocs de lecture à voix haute, trésors ;
3. **Lier** — noms de créatures, objets et zones → `@UUID` **réels**, vérifiés contre le monde.

## Statut prescriptif

Framework par défaut, pas procédure obligatoire. Si le MJ demande une version rapide (« traduis-moi juste ce paragraphe »), livre le bloc markdown seul, sans notes. Les seuls éléments **réellement obligatoires** sont ceux marqués **« Toujours… »**.

## Protocole

### 1. Annonce

```
🌍 SKILL : journal-translate-importer
📂 CONTEXTE : glossaire.md (dossier du skill — fait autorité sur les termes)
🗺️  MONDE : <titre lu dans world-index.jsonl> (<n> documents)
🎛️  MODE : translate_enrich (défaut)
```

### 2. Lire le contexte

- **`glossaire.md`** (dans le dossier de ce skill) **s'il existe** — ses choix de traduction **priment** sur le glossaire canonique. Il porte aussi les préférences de campagne : langue du Foundry du MJ, unités, et le chantier en cours.
- **`MODE-EMPLOI.md`** — la recette complète côté MJ (ordre des étapes, commandes, table symptôme → cause). À lire avant de proposer un enchaînement d'outils, et **à tenir à jour** quand la procédure change.
- Pas de glossaire ? Traduire quand même, et proposer les termes à y consigner à la fin. Ne pas l'écrire sans l'accord du MJ.

### 3. Récupérer le texte source

Le MJ colle le texte anglais (ou donne un fichier). N'invente rien : travailler **uniquement** avec ce qui est fourni. Si le passage est tronqué en plein milieu d'une phrase ou d'une règle, le signaler avant de livrer.

### 4. Traduire

Lire **`reference.md`** (dossier du skill) pour les tables complètes d'enrichers, le glossaire canonique D&D 5e FR, la mise en forme Foundry et l'exemple de bout en bout. Règles cardinales :

- **Toujours** reproduire à l'identique l'intérieur de `[[ … ]]`, `@Truc[ … ]`, `&Reference[ … ]` : les clés (`dexterity`, `nature`, `cold`, `prone`), les mots-clés (`dc=`, `passive`), les UUID et les formules de dés sont du **code**, jamais du texte. Seuls les libellés entre `{ }` se traduisent.
- **Toujours** livrer la traduction dans **un seul bloc de code markdown** (fence à 4 backticks), copiable sans recomposition.
- **Toujours** signaler les arbitrages : noms propres traduits ou conservés, liens sans libellé, UUID dont l'existence dans le monde du MJ est à vérifier, jets non convertibles.
- **Ne jamais** inventer d'UUID, d'identifiant de compendium, ni de contenu absent de la source.
- Nombres (DD, PV, CA, portées, quantités) recopiés tels quels — une traduction ne rééquilibre pas une rencontre.
- Noms propres **conservés en anglais** par défaut (sauf nom transparent, nom déjà francisé dans le glossaire, ou traduction officielle signalée par le MJ).
- Unités **en pieds** par défaut (natif Foundry). Question posée une seule fois, réponse notée au glossaire.
- Libellés `{…}` sur les enrichers **seulement si le Foundry du MJ est en anglais** (il localise les enrichers automatiquement). Question posée une seule fois, réponse notée au glossaire.
- Texte d'ambiance en `>` (citation), vouvoiement, présent, phrases lisibles à voix haute d'un seul souffle.

### 5. Lier au monde réel — l'index UUID

**Un UUID ne s'invente pas et ne se recopie pas : il se résout.** L'outil `scripts/world-index.mjs` lit la base LevelDB du monde du MJ et en tire `world-index.jsonl` (une ligne par document : nom, UUID, type, et pour les pages de journal leurs **ancres de titre**).

```bash
node scripts/world-index.mjs --build                      # (re)construit l'index du monde par défaut
node scripts/world-index.mjs --build --world <chemin>     # autre monde (serveur, autre campagne)
node scripts/world-index.mjs --find "bullywug" --kind Actor
node scripts/world-index.mjs --check <fichier.md> --journal <journalId>   # avant import
node scripts/world-index.mjs --check-world ["motif de journal"]           # après import
```

Protocole :

1. **Index absent ou périmé** (le MJ a importé du contenu depuis) → `--build`. Il est bon marché, le refaire ne coûte rien.
2. **Chercher par le nom ANGLAIS** : le monde est peuplé de statblocs anglais même quand le texte est français. « grenouillards » → chercher `bullywug`. Tenir la correspondance FR → EN dans `glossaire.md`.
3. **Toujours** faire passer le résultat par `--check` avant de livrer : il détecte les documents absents et les **ancres caduques**, et propose les candidats.
4. **Ne jamais** livrer un UUID non résolu par l'index. Un lien inventé est pire que pas de lien : il casse en silence.
5. Un UUID venant d'une traduction précédente, d'un autre monde ou d'un autre outil est **suspect par défaut** — le vérifier, pas le faire confiance.

⚠️ **Un lien cassé se diagnostique dans le MONDE, jamais dans le `.md`.** `--check` ne lit que le
fichier de travail : il dira « 0 problème » sur un `.md` impeccable pendant que la page ouverte
à la table reste cassée. Trois écarts qu'il ne peut pas voir — l'import n'a pas été refait, la
page a été retouchée à la main dans Foundry, ou le journal incriminé est un **héritage qui n'a
jamais eu de `.md`**. Quand le MJ signale un lien mort, commencer par `--build` puis
**`--check-world`** ; ne conclure qu'après. Corollaire fréquent : le journal qu'il regarde n'est
pas celui qu'on vient de produire — vérifier **quel** journal porte le lien avant de le réparer.

⚠️ **Le piège des ancres.** Un lien vers une zone pointe une ancre de titre : `@UUID[.<pageId>#<ancre>]`. L'ancre est dérivée du **titre tel qu'il est actuellement dans la page**. Traduire les titres d'une page **change toutes ses ancres** — « 2G. Upper Barracks » (`#2g.-upper-barracks`) devient « 2G. Casernes supérieures » (`#2g.-casernes-superieures`). Tous les liens qui visaient l'ancien slug sont morts. C'est le premier motif de lien brisé sur une page traduite ; `--check` le trouve.

### 6. Modes

| Mode | Déclencheurs | Ce que ça fait |
|---|---|---|
| **translate_enrich** *(défaut)* | « traduis ce passage », « en français pour Foundry » | Traduit **et** convertit les jets chiffrés écrits en toutes lettres en enrichers |
| **translate** | « traduis seulement », « touche pas à la mise en forme » | Traduit, préserve les enrichers existants, n'en crée aucun |
| **enrich_only** | « ajoute les enrichers », « rends ça cliquable » | Texte déjà en français : injecte seulement enrichers et liens |
| **journal_build** | « structure ce texte », « fais-en une entrée de journal », « prépare ça pour Foundry » | Découpe un pavé collé en **pages / sections** (une par zone), applique la mise en forme, enrichit **et** résout les liens. Livre au format d'intégration choisi |
| **link_repair** | « vérifie les liens », « répare les UUID », « les liens sont cassés » | Ne touche pas au texte : passe `--build` puis `--check-world` (**et** `--check` si un `.md` existe), identifie le journal réellement porteur du lien, corrige les UUID et ancres, rend un rapport + le texte corrigé |
| **retranslate** | « refais ce passage », « change tel terme » | Reprend une traduction en appliquant une correction de glossaire, et propage le terme partout |

Défaut **translate_enrich** : la cible est Foundry, un jet non cliquable est un jet à moitié importé. Ne convertir que ce qui est **explicitement chiffré** dans la source — « the DM sets an appropriate DC » reste une phrase.

### 7. Livrer — trois voies d'intégration

Choisir selon la **taille** de ce qui est livré. En cas de doute, demander une fois au MJ, puis noter sa préférence dans `glossaire.md`.

| Voie | Quand | Comment le MJ l'intègre |
|---|---|---|
| **Bloc markdown** *(défaut)* | une zone, une section, un paragraphe | Copier le bloc → coller dans une page de journal réglée en format **Markdown** |
| **Fichier `.json` + macro** | un journal entier, ou plusieurs journaux qui se citent | `make-journal.mjs` → déposer dans `Data/journaux-fr` → lancer la macro `import-macro.js` |
| **Correctif ciblé** | mode `link_repair` | Liste « chercher / remplacer », pour ne pas recoller toute la page |

⚠️ **Ne pas confondre les deux imports.** Le clic droit → « Importer des données » de Foundry
conserve l'`_id` de l'entrée de **destination** : tout lien croisé calculé d'avance pointe à
côté. Dès qu'un journal est cité par un autre, passer par la **macro** (`keepId: true`).

**Plusieurs journaux qui se citent** — c'est le cas normal quand on éclate un gros journal en
un journal par scène. La règle : ne **jamais** écrire un `@UUID` à la main entre journaux,
écrire `@Page[<cléJournal>/<clépage>]{libellé}` et laisser `make-journal.mjs` le résoudre.
Les identifiants étant dérivés par hachage des clés, **une référence vers un journal pas
encore créé est valide** — elle s'activera à sa création. Détails, conventions de clés et
découpage recommandé : `reference.md`.

⚠️ **Un lien de zone ne doit jamais porter l'id de son propre journal.** `make-journal.mjs`
sort les liens **internes** au journal en forme relative (`@UUID[.<pageId>#<ancre>]`), que
Foundry résout contre le document porteur : le `.json` s'importe alors dans n'importe quelle
entrée, sur n'importe quel serveur. Les liens **entre journaux**, eux, portent l'id de leur
cible et n'ont de sens qu'avec un import `keepId`. Un lien **rouge, chaîne brisée** = un id de
document qui n'existe pas dans ce monde-là ; une ancre morte, elle, donne un lien d'apparence
normale qui ne va nulle part. Les deux symptômes ne mènent pas au même diagnostic.

### 8. Clore

Après le bloc, une courte section **📝 Notes** (hors du bloc) : enrichers créés, **liens résolus** (nom → UUID) et **liens réparés**, noms propres conservés/traduits, choix à valider, termes à ajouter à `glossaire.md` (proposés, jamais écrits d'office), avertissements (lien introuvable, passage ambigu).

Un lien qui n'a pas pu être résolu se signale **explicitement** : ne pas le laisser passer sous silence, ne pas le remplacer par un UUID plausible.

Si le MJ a demandé une version rapide, ne livrer que le bloc.

### 9. Langue

**Réponse en français.**

## Anti-patterns

- ❌ Traduire l'intérieur d'un enricher ou d'un UUID → l'entrée de journal arrive morte dans Foundry
- ❌ Inventer un UUID ou un identifiant de compendium « plausible » → lien brisé silencieux, pire que pas de lien
- ❌ Écrire le markdown d'une page dans `text.content` → il est rendu comme du HTML, tout le formatage disparaît sans la moindre erreur. Le markdown va dans `text.markdown` (cf. `reference.md`)
- ❌ Recopier un UUID d'une traduction précédente sans le passer à `--check` → il vient peut-être d'un autre monde
- ❌ Répondre « le lien est bon » sur la foi du seul `--check` du `.md` → c'est le monde qui est affiché à la table, pas le fichier de travail
- ❌ Traduire les titres d'une page sans reprendre les ancres qui les visent → toute la table de liens internes meurt
- ❌ Convertir un test de compétence en `[[/save]]` → le joueur lance une sauvegarde à la place d'un test
- ❌ Réécrire, condenser ou embellir la source → le MJ perd la correspondance avec son module
- ❌ Ajouter des libellés `{…}` sur un Foundry déjà en français → doublon d'affichage
- ❌ Convertir en enricher un jet dont le module ne donne pas le DD
- ❌ Traduire les noms propres sans le dire, ou différemment d'une session à l'autre
- ❌ Livrer la traduction en morceaux dans le fil de la réponse au lieu d'un bloc unique copiable
- ❌ Écrire dans `glossaire.md` sans l'accord du MJ
