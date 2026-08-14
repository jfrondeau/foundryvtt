---
name: journal-translate-importer
description: Traduit un passage de quête, de module ou d'aventure D&D / TTRPG de l'anglais vers le français, en markdown prêt à copier-coller dans une entrée de journal Foundry VTT — les formules de jets de dés (enrichers [[/save]], [[/check]], [[/damage]]) et les liens de référence (@UUID, &Reference) sont préservés intacts, et les jets écrits en toutes lettres sont convertis en enrichers cliquables. Se déclenche quand le MJ demande de traduire, franciser ou passer en français un texte de quête, une description de lieu, un texte d'ambiance (« read-aloud », « boxed text »), une section de module, ou parle d'importer / coller du contenu dans une entrée de journal Foundry VTT.
---

# Traduction de quête → entrée de journal Foundry VTT

Ce skill fait **une** chose : prendre un passage de module en anglais et rendre un **bloc markdown copiable d'un seul geste** dans une entrée de journal Foundry VTT — français à la table, mécanique intacte pour le moteur dnd5e.

Il ne réécrit pas le module, ne l'améliore pas, ne le résume pas. Il le **transporte**.

## Statut prescriptif

Framework par défaut, pas procédure obligatoire. Si le MJ demande une version rapide (« traduis-moi juste ce paragraphe »), livre le bloc markdown seul, sans notes. Les seuls éléments **réellement obligatoires** sont ceux marqués **« Toujours… »**.

## Protocole

### 1. Annonce

```
🌍 SKILL : journal-translate-importer
📂 CONTEXTE : glossaire.md (dossier du skill — fait autorité sur les termes)
🎛️  MODE : translate_enrich (défaut)
```

### 2. Lire le contexte

- **`glossaire.md`** (dans le dossier de ce skill) **s'il existe** — ses choix de traduction **priment** sur le glossaire canonique. Il porte aussi les préférences de campagne : langue du Foundry du MJ, unités.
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

### 5. Modes

| Mode | Déclencheurs | Ce que ça fait |
|---|---|---|
| **translate_enrich** *(défaut)* | « traduis ce passage », « en français pour Foundry » | Traduit **et** convertit les jets chiffrés écrits en toutes lettres en enrichers |
| **translate** | « traduis seulement », « touche pas à la mise en forme » | Traduit, préserve les enrichers existants, n'en crée aucun |
| **enrich_only** | « ajoute les enrichers », « rends ça cliquable » | Texte déjà en français : injecte seulement enrichers et liens |
| **retranslate** | « refais ce passage », « change tel terme » | Reprend une traduction en appliquant une correction de glossaire, et propage le terme partout |

Défaut **translate_enrich** : la cible est Foundry, un jet non cliquable est un jet à moitié importé. Ne convertir que ce qui est **explicitement chiffré** dans la source — « the DM sets an appropriate DC » reste une phrase.

### 6. Clore

Après le bloc, une courte section **📝 Notes** (hors du bloc) : enrichers créés, noms propres conservés/traduits, choix à valider, termes à ajouter à `glossaire.md` (proposés, jamais écrits d'office), avertissements (lien brisé, passage ambigu).

Si le MJ a demandé une version rapide, ne livrer que le bloc.

### 7. Langue

**Réponse en français.**

## Anti-patterns

- ❌ Traduire l'intérieur d'un enricher ou d'un UUID → l'entrée de journal arrive morte dans Foundry
- ❌ Inventer un UUID ou un identifiant de compendium « plausible » → lien brisé silencieux, pire que pas de lien
- ❌ Réécrire, condenser ou embellir la source → le MJ perd la correspondance avec son module
- ❌ Ajouter des libellés `{…}` sur un Foundry déjà en français → doublon d'affichage
- ❌ Convertir en enricher un jet dont le module ne donne pas le DD
- ❌ Traduire les noms propres sans le dire, ou différemment d'une session à l'autre
- ❌ Livrer la traduction en morceaux dans le fil de la réponse au lieu d'un bloc unique copiable
- ❌ Écrire dans `glossaire.md` sans l'accord du MJ
