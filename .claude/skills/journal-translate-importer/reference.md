# Référence — traduction EN → FR pour entrées de journal Foundry VTT

Tables complètes, glossaire canonique et exemple de bout en bout. Le protocole vit dans `SKILL.md` ; ce fichier est la matière.

---

## 🔒 Les invariants — ce qui ne se traduit JAMAIS

C'est le cœur du skill. Tout le reste est de la littérature.

### 1. L'intérieur des enrichers de jets

Les clés du système dnd5e sont des **identifiants anglais**. Traduites, l'enricher se casse et Foundry affiche du texte brut.

| ✅ Correct | ❌ Cassé |
|---|---|
| `[[/save dexterity 18]]` | `[[/save dextérité 18]]` |
| `[[/check intelligence nature dc=20]]` | `[[/check intelligence nature dd=20]]` |
| `[[/damage 4d6 cold]]` | `[[/damage 4d6 froid]]` |
| `&Reference[prone]` | `&Reference[à terre]` |

Restent en anglais, sans exception : les noms de caractéristiques, de compétences, de types de dégâts, d'états, les mots-clés `dc=`, `passive`, `format=long`, `average`, et les formules (`4d6`, `1d20+7`, `2d10 + 5`).

### 2. L'intérieur des liens de référence

`@UUID[Compendium.dnd5e.items.Item.a1B2c3]{Cloak of Elvenkind}`
→ le **chemin** entre crochets est un identifiant : intouchable.
→ seul le **libellé entre accolades** se traduit : `{Cape elfique}`.

Si le lien n'a pas de libellé, en **ajouter un en français** plutôt que de laisser l'anglais s'afficher :
`@UUID[…Item.a1B2c3]` → `@UUID[…Item.a1B2c3]{Cape elfique}`

Même règle pour `@Actor[…]`, `@Item[…]`, `@JournalEntry[…]`, `@Scene[…]`, `@Macro[…]`, `@RollTable[…]`, `@Embed[…]`.

### 3. Les nombres

DD, PV, CA, portées, quantités de pièces, nombres de créatures : recopiés tels quels. Une traduction ne rééquilibre pas une rencontre.

---

## 🎲 Aide-mémoire des enrichers (système dnd5e)

> Formes ci-dessous **relevées dans la source du système installé** (dnd5e 5.3.3). Les deux
> syntaxes coexistent : **positionnelle** (`[[/check acrobatics 15]]`, historique) et
> **nommée** (`[[/check skill=acr dc=15]]`, celle qu'emploie le contenu importé). **Préférer
> la forme nommée** : c'est celle du contenu du monde, et elle lève toute ambiguïté.

### ⚠️ Test ≠ sauvegarde — la confusion qui coûte le plus cher

C'est l'erreur la plus fréquente, et elle est **silencieuse** : le lien s'affiche, se clique,
et fait lancer le mauvais jet.

| La source dit | Ce qu'il faut écrire |
|---|---|
| *DC 10 Dexterity (**Acrobatics**) **check*** | `[[/check skill=acr dc=10]]` |
| *DC 10 Dexterity **saving throw*** | `[[/save ability=dex dc=10]]` |

Un nom de **compétence** entre parenthèses ⇒ c'est un **test** (`/check`), jamais un `/save`.
De même, forcer une serrure aux outils de voleur est un **test d'outil**, pas une sauvegarde.

### Tests (`/check`)

| Intention | Écriture |
|---|---|
| Test d'Acrobaties DD 20 | `[[/check skill=acr dc=20]]` |
| Test de Force (Acrobaties) | `[[/check ability=str skill=acr]]` |
| Acrobaties **ou** Athlétisme, DD 15 | `[[/check skill=acr/ath dc=15]]` |
| Test de caractéristique pur | `[[/check ability=dex dc=15]]` |
| Test d'outil (outils de voleur) | `[[/check tool=thief dc=15]]` |
| Escamotage avec les outils de voleur | `[[/check skill=slt tool=thief]]` |
| Perception passive 15 | `[[/check skill=prc dc=15 passive]]` |

**Clés de compétence** (celles du système — les écrire, ne pas les deviner) :

| Clé | Compétence | Clé | Compétence | Clé | Compétence |
|---|---|---|---|---|---|
| `acr` | Acrobaties | `ani` | Dressage | `arc` | Arcanes |
| `ath` | Athlétisme | `dec` | Tromperie | `his` | Histoire |
| `ins` | Intuition | `inv` | Investigation | `itm` | Intimidation |
| `med` | Médecine | `nat` | Nature | `per` | **Persuasion** |
| `prc` | **Perception** | `prf` | Représentation | `rel` | Religion |
| `slt` | Escamotage | `ste` | Discrétion | `sur` | Survie |

⚠️ Piège : `per` = **Persuasion**, `prc` = **Perception**, `prf` = Représentation. Se tromper
donne un jet valide mais faux.

**Caractéristiques** : `str` `dex` `con` `int` `wis` `cha`.

### Sauvegardes (`/save`)

| Intention | Écriture |
|---|---|
| JS de Dextérité DD 20 | `[[/save ability=dex dc=20]]` |
| Force **ou** Dextérité, DD 20 | `[[/save ability=str/dex dc=20]]` |
| JS de concentration DD 10 | `[[/concentration 10]]` |

### Dégâts, soins, jets bruts

| Intention | Écriture |
|---|---|
| 2d6 dégâts de feu | `[[/damage 2d6 type=fire]]` |
| Feu **ou** froid (au choix) | `[[/damage 2d6 type=fire/cold]]` |
| Deux types cumulés | `[[/damage 1d6 fire & 1d6 cold]]` |
| Avec la moyenne affichée | `[[/damage 2d6 type=bludgeoning average=true]]` |
| Soins 2d4+2 | `[[/heal 2d4 + 2]]` |
| Jet libre visible | `[[/r 1d100]]` |
| Jet libre caché (MJ) | `[[/gmr 1d20]]` |

### États et règles

`&Reference[condition=unconscious]`, `&Reference[prone]`, `&Reference[skill=Acrobatics]`
→ Foundry affiche la fiche de règle au survol. Toujours préférer `&Reference[…]` à un état
écrit en texte plat.

Types acceptés (`&Reference[<type>=<valeur>]`) : `rule`, `ability`, `skill`, `condition`,
`damage`, `creatureType`, `areaOfEffect`, `spellComponent`, `spellSchool`. Sans clé, le
système cherche la valeur dans tous les types (`&Reference[prone]` fonctionne).

⚠️ `&Reference[skill=Acrobatics]` **n'est pas un jet** : c'est une fiche de règle. Il ne
remplace pas `[[/check skill=acr dc=…]]`, il l'accompagne au mieux.

> ⚠️ Les enrichers évoluent avec les versions du système dnd5e. `[[/save]]`, `[[/check]]`, `&Reference[]` et `@UUID[]` sont stables. Pour `[[/damage]]`, `[[/heal]]`, `[[/concentration]]` et `[[/attack]]`, si le MJ signale qu'un bloc ne s'affiche pas, **le dégrader en texte simple** plutôt que d'insister.

### Le libellé français des enrichers

Foundry localise **automatiquement** l'affichage des enrichers selon la langue du client. Deux cas :

- **Foundry du MJ en français** → n'ajoute aucun libellé. `[[/save dexterity 18]]` s'affichera déjà « JS de Dextérité DD 18 ». Ajouter `{…}` ferait doublon et figerait la traduction.
- **Foundry du MJ en anglais** → ajouter un libellé : `[[/save dexterity 18]]{JS de Dextérité DD 18}`.

**Poser la question UNE fois**, à la première utilisation du skill, puis noter la réponse en tête de `glossaire.md`. Par défaut, en l'absence de réponse : **pas de libellé** (Foundry FR).

---

## 🔁 Conversion du texte plat → enricher (mode `translate_enrich`)

Les PDF de modules n'ont aucun enricher. Motifs à reconnaître dans la source anglaise :

| Source | Devient |
|---|---|
| `DC 15 Dexterity saving throw` | `[[/save ability=dex dc=15]]` |
| `DC 15 Dexterity or Constitution saving throw` | `[[/save ability=dex/con dc=15]]` |
| `DC 14 Intelligence (Investigation) check` | `[[/check ability=int skill=inv dc=14]]` |
| `DC 12 Perception check` | `[[/check skill=prc dc=12]]` |
| `passive Perception of 15 or higher` | `[[/check skill=prc dc=15 passive]]` |
| `DC 15 check with thieves' tools` | `[[/check tool=thief dc=15]]` |
| `takes 4d6 fire damage` | `subit [[/damage 4d6 type=fire]]` |
| `regains 2d4 + 2 hit points` | `récupère [[/heal 2d4 + 2]] points de vie` |
| `is knocked prone` | `est &Reference[prone]` |
| `DC 13 Constitution saving throw against being poisoned` | `[[/save ability=con dc=13]]` contre l'état `&Reference[condition=poisoned]` |

Le texte **français** se convertit de la même façon : « un jet de Sagesse (Perception) de DD 20
réussi » → `[[/check ability=wis skill=prc dc=20]]`, « un jet de Dextérité (Acrobaties) DD 10 »
→ `[[/check skill=acr dc=10]]`.

**Règle de prudence** : ne convertir que ce qui est **explicitement chiffré** dans la source. « The DM sets an appropriate DC » reste une phrase, pas un enricher.

---

## 🗺️ Décisions de traduction

### Noms propres

**Par défaut : conservés en anglais.** Les joueurs ont la carte, le module et parfois le VTT sous les yeux en anglais ; renommer *Castle Naerytar* casse la correspondance.

Exceptions :
1. Le MJ a déjà un nom français attesté dans `glossaire.md` → utiliser **le sien**, il fait autorité.
2. Le nom est **transparent et parlant** (*the Sunken Shrine*, *the Old Road*) → traduire, car c'est de la description déguisée.
3. Une traduction officielle française du module existe et le MJ l'a signalée → l'employer.

En cas de première rencontre d'un nom traduit, glisser l'original entre parenthèses **une seule fois** : « le Sanctuaire englouti (*the Sunken Shrine*) ».

### Unités de distance et de poids

**Par défaut : conservées en pieds / livres.** C'est l'unité native du système dnd5e, celle des grilles de scènes et des portées d'objets. Convertir le texte crée un décalage avec ce que Foundry mesure à l'écran.

Si le MJ demande le métrique : conversion officielle 5 pi = 1,50 m, 10 pi = 3 m, 30 pi = 9 m, 60 pi = 18 m, 120 pi = 36 m. Poser la question **une fois**, la noter dans le glossaire.

### Adresse aux joueurs

Le texte d'ambiance (*read-aloud*) s'adresse au groupe : **« vous »**, présent de l'indicatif, phrases courtes. Ce texte sera lu **à voix haute** — si une phrase ne se dit pas d'un souffle, elle est mal traduite.

### Registre

Le module donne le ton ; la traduction le suit. Pas de modernisation, pas d'archaïsme ajouté. Un manuel technique (« A creature that enters the area… ») reste technique en français.

---

## 📖 Glossaire canonique (D&D 5e FR)

**Caractéristiques** : Force · Dextérité · Constitution · Intelligence · Sagesse · Charisme

**Compétences** : Acrobaties (Acrobatics) · Arcanes (Arcana) · Athlétisme (Athletics) · Discrétion (Stealth) · Dressage (Animal Handling) · Escamotage (Sleight of Hand) · Histoire (History) · Intimidation · Intuition (Insight) · Investigation · Médecine (Medicine) · Nature · Perception · Persuasion · Religion · Représentation (Performance) · Survie (Survival) · Tromperie (Deception)

**Termes de jeu**

| Anglais | Français |
|---|---|
| DC (Difficulty Class) | DD (degré de difficulté) |
| saving throw | jet de sauvegarde (JS) |
| ability check / skill check | test de caractéristique / test de compétence |
| AC (Armor Class) | CA (classe d'armure) |
| hit points | points de vie (pv) |
| hit dice | dés de vie |
| advantage / disadvantage | avantage / désavantage |
| proficiency bonus | bonus de maîtrise |
| short rest / long rest | repos court / repos long |
| action / bonus action / reaction | action / action bonus / réaction |
| round / turn | round / tour |
| speed | vitesse |
| range | portée |
| difficult terrain | terrain difficile |
| darkvision | vision dans le noir |
| cantrip | tour de magie |
| spell slot | emplacement de sort |
| spell save DC | DD de sauvegarde des sorts |
| lair action / legendary action | action de repaire / action légendaire |
| challenge rating (CR) | facteur de puissance (FP) |
| DM / GM | MJ |

**États** (clé anglaise à conserver dans `&Reference[…]`) : blinded → aveuglé · charmed → charmé · deafened → assourdi · exhaustion → épuisement · frightened → effrayé · grappled → agrippé · incapacitated → neutralisé · invisible → invisible · paralyzed → paralysé · petrified → pétrifié · poisoned → empoisonné · prone → à terre · restrained → entravé · stunned → étourdi · unconscious → inconscient

**Types de dégâts** (clé anglaise) : acid → acide · bludgeoning → contondant · cold → froid · fire → feu · force → force · lightning → foudre · necrotic → nécrotique · piercing → perforant · poison → poison · psychic → psychique · radiant → radiant · slashing → tranchant · thunder → tonnerre

### Le glossaire de campagne — `glossaire.md`

Fichier voisin de ce document, **optionnel** mais fortement recommandé dès la deuxième traduction : il garantit qu'un même nom ne devient pas trois choses différentes sur dix sessions.

- **Toujours le lire s'il existe** avant de traduire, et ses choix priment sur le glossaire canonique ci-dessus.
- À la fin de chaque traduction, **proposer** les nouveaux termes à y ajouter (noms propres, titres, jargon du module). Le MJ décide ; ne pas écrire dans le fichier sans son accord.

Format d'une ligne : `| Sunken Shrine | Sanctuaire englouti | lieu — session 7 |`

---

## 🔗 Liens, ancres et UUID — la mécanique

### Les formes d'UUID

| Cible | Écriture |
|---|---|
| Acteur / objet du monde | `@UUID[Actor.wfQmyrDlIhIV5dyO]{grenouillard}` |
| Page d'une entrée de journal | `@UUID[JournalEntry.<jid>.JournalEntryPage.<pid>]{annexe D}` |
| **Section** d'une page (ancre de titre) | `@UUID[JournalEntry.<jid>.JournalEntryPage.<pid>#2g.-casernes-superieures]{zone 2G}` |
| Section d'une page **du même journal** | `@UUID[.<pid>#<ancre>]{zone 2G}` |
| Document de compendium | `@UUID[Compendium.<pack>.Actor.<id>]{…}` |

La forme relative `.<pid>` n'est valable **que** depuis une page du même `JournalEntry`.
Déplacer la page dans une autre entrée casse tous ses liens relatifs — dans ce cas, écrire
la forme absolue.

### Comment Foundry fabrique une ancre

`slugifyHeading` : diacritiques réduits (`é`→`e`), minuscules, espaces et tirets fusionnés
en `-`, apostrophes et guillemets **supprimés**, tronqué à 64 caractères. La ponctuation
restante (`.`, `,`, `:`) est **conservée**.

| Titre | Ancre |
|---|---|
| `2G. Casernes supérieures` | `#2g.-casernes-superieures` |
| `2I, J, K. Salles vacantes` | `#2i,-j,-k.-salles-vacantes` |
| `16. Talis's Hall` | `#16.-taliss-hall` |
| `Chapitre 6 : Château Naerytar` | `#chapitre-6-:-chateau-naerytar` |

Deux titres identiques dans une même page (« Trésor » répété) : le second reçoit `$1`, le
troisième `$2`. **Lier un « Trésor » est donc fragile** — préférer lier la zone parente.

### L'index du monde

`world-index.jsonl` (racine du skill), une ligne par document :

```json
{"n":"Bullywug Warrior","u":"Actor.87eg8xlC6nuYBs86","k":"Actor","t":"npc"}
{"n":"Ch. 6: Castle Naerytar","u":"JournalEntry.6ygYY5JhXmGbtVPO.JournalEntryPage.0000000000000006",
 "k":"JournalEntryPage","a":[{"t":"2G. Casernes supérieures","s":"2g.-casernes-superieures"}],"jn":"Hoard of the Dragon Queen"}
```

Le chercher au `grep` ou via `--find` ; **ne pas le charger en entier** dans le contexte.

**Le monde parle anglais.** Même dans une campagne menée en français, les statblocs importés
gardent leur nom anglais (`Bullywug Warrior`, `Thieves' Tools`). Toujours chercher par le nom
anglais, puis poser le libellé français dans `{…}`.

---

## 📦 Import d'un journal entier — fichier `.json`

Pour plus d'une page, le copier-coller devient pénible. Un fichier au schéma `JournalEntry`
s'importe d'un coup :

```json
{
  "name": "Chapitre 6 — Château Naerytar",
  "_id": "sS4HZZ7tD95qyHae",
  "folder": null,
  "pages": [
    {
      "name": "2A. Châtelet supérieur",
      "_id": "QOgpfFqeVkpNmqxd",
      "type": "text",
      "title": { "show": true, "level": 1 },
      "text": {
        "format": 2,
        "markdown": "## Sous-section\n\nLe markdown de la page, enrichers compris.",
        "content": "<h1>Sous-section</h1>\n<p>Le markdown de la page, enrichers compris.</p>"
      },
      "sort": 100000,
      "ownership": { "default": -1 }
    }
  ]
}
```

### ⚠️ `text.markdown` et `text.content` sont DEUX champs

C'est le piège qui coûte le plus cher, parce qu'il ne provoque aucune erreur : la page
s'importe, le texte est là, et **tout le formatage a disparu**.

| Champ | Rôle |
|---|---|
| `text.markdown` | la **source** markdown, ce qu'on édite |
| `text.content` | le **HTML affiché** — c'est lui, et lui seul, que Foundry rend |
| `text.format` | `2` = markdown, `1` = HTML |

**Qui régénère `content`, et quand.** C'est toute la subtilité — les deux chemins ne se
valent pas :

| Chemin | `content` régénéré depuis `markdown` ? |
|---|---|
| Créer / modifier une **page** (édition dans Foundry, `JournalEntry.create`) | **oui** — `JournalEntryPage#_preCreate` / `#_preUpdate` |
| Remplacer en bloc la collection `pages` d'un **journal** (« Importer des données ») | **non** — ces crochets ne se déclenchent pas |

**Conséquence : écrire les DEUX champs.** Un fichier d'import qui ne porte que `markdown`
produit des pages avec leur titre et **un corps vide** (constaté : `text.content` absent sur
les 12 pages après import). Le `content` livré n'est qu'une valeur de départ — dès la
première édition dans Foundry, `_preUpdate` le régénère à partir du markdown retouché. Il ne
fige donc rien et ne bloque aucune retouche.

L'erreur inverse — mettre le markdown *dans* `content` en laissant `markdown` vide — le fait
rendre **comme du HTML**, où les sauts de ligne ne comptent pas. Symptômes : un seul pavé de
texte, et un `\##` devant les titres quand on rouvre l'éditeur (il reconvertit ce faux HTML
en markdown et échappe le `#`).

Options showdown de Foundry, à reproduire à l'identique pour pré-rendre :
`disableForced4SpacesIndentedSublists`, `noHeaderId`, `parseImgDimensions`, `strikethrough`,
`tables`, `tablesHeaderId` — toutes à `true`.

⚠️ **Piège de diagnostic.** Le HTML stocké après import porte `<hr>` là où showdown écrit
`<hr />`. Ce n'est **pas** la preuve que le serveur a régénéré le contenu : c'est le
nettoyage du champ `HTMLField`, qui s'applique aussi bien au HTML qu'on fournit soi-même. Les
deux hypothèses prédisent le même résultat — pour trancher, regarder si `text.content` existe
après un import qui ne fournit que `markdown`.

**Conséquence pour le flux de travail** : une retouche faite dans Foundry vit dans
`text.markdown` de la page, pas dans le fichier source. Régénérer et réimporter l'écrase. Ou
bien on retouche la source `.md` et on réimporte, ou bien on retouche dans Foundry et on
récupère le markdown depuis le monde avant la prochaine génération.

Deux comportements du rendu qui **ne sont pas des bugs** :

- `&Reference[…]` ressort en `&amp;Reference[…]` dans le HTML. C'est correct : Foundry
  enrichit en parcourant les nœuds de texte du DOM, où l'entité est déjà décodée. Le contenu
  natif importé stocke exactement la même chose.
- Un enricher dans un en-tête de tableau (`| [[/r d12]] | …`) fait apparaître son texte dans
  l'attribut `id` de la colonne (option `tablesHeaderId`). Sans effet à l'affichage.
- `title.level` fixe le niveau du titre de page ; les titres **dans** le contenu commencent
  donc un cran plus bas (`##`, `###`).
- `ownership.default: -1` = hérité (invisible aux joueurs par défaut). Mettre `2` pour une
  page que les joueurs doivent pouvoir lire.
- `sort` fixe l'ordre des pages dans la barre latérale du journal.

### Les deux voies d'import — elles ne sont PAS équivalentes

| | Clic droit → « Importer des données » | Macro `import-macro.js` |
|---|---|---|
| Cible | une entrée **déjà créée**, écrasée | crée **ou** met à jour, en lot |
| `_id` du journal | **celui de la destination** — l'`_id` du fichier est jeté | **celui du fichier** (`keepId: true`) |
| Liens croisés pré-calculés | ❌ pointent à côté | ✅ tiennent |
| Rejouable | non (il faut recréer une entrée) | oui (même fichier → même document mis à jour) |

Le comportement de l'import manuel vient de `preserveOnImport: ["_id", "sort", "ownership",
"folder"]` : ces champs de la **destination** sont conservés, le reste est remplacé. C'est
très bien pour un journal isolé sans lien entrant — et inutilisable dès qu'on veut un réseau
de journaux qui se citent.

### Identifiants déterministes — la clé du multi-journaux

`make-journal.mjs` ne tire pas d'identifiants au hasard : il les **dérive par hachage d'une
clé stable** (`ch6-chateau-naerytar/2a-chatelet-superieur` → `QOgpfFqeVkpNmqxd`). Donc :

- on peut écrire **aujourd'hui** un lien vers une page d'un journal qui sera créé **demain** ;
- régénérer et réimporter **met à jour** au lieu de dupliquer ;
- rien n'est à renuméroter quand on éclate un gros journal en plusieurs petits.

Dans la source markdown, on écrit `@Page[…]`, résolu à la génération :

| Écriture | Vise |
|---|---|
| `@Page[#2g-casernes-superieures]{zone 2G}` | une page du **même** journal |
| `@Page[ch7-pavillon/16-hall-de-talis]{le hall de Talis}` | une page d'un **autre** journal (même pas encore créé) |

⚠️ Deux pages de même titre dans un journal (« Trésor » répété) donnent la même clé : le
générateur suffixe et prévient. Un titre répété rend le lien **instable** — renommer
(« Trésor de 2E »), ou faire du trésor une sous-section `##` plutôt qu'une page.

### Format de la source markdown

```markdown
---
journal: Chapitre 6 — Château Naerytar
id: ch6-chateau-naerytar
---

# Rez-de-chaussée                 ← un titre de niveau 1 = une PAGE

## 1A. Châtelet                   ← rendu en <h1> (remontée d'un cran)

Corps de la section.

**Trésor**                        ← étiquette générique : en gras, pas un titre

Contenu du trésor.

# Deuxième étage

…
```

**Niveaux de titre : ce qui est écrit ≠ ce qui est rendu.** Dans la source, `# ` est réservé
au découpage en pages ; les titres du corps commencent donc à `##`. À la génération, ils sont
**remontés d'un cran** (`##` → `#`, `###` → `##`) : le titre de la page est déjà affiché par
Foundry (`title.show`), la première section du corps doit donc se lire comme un titre de
premier niveau. Mettre `promote: 0` dans l'en-tête pour conserver les niveaux écrits.

**Les étiquettes génériques ne sont pas des titres.** « Trésor », répété neuf fois dans un
chapitre, encombre la table des matières de la page et ne peut servir de cible de lien (même
texte partout). On les rend en **gras** sur leur propre ligne. `page-to-markdown.mjs` le fait
avec `--inline-headings "Trésor"` (liste séparée par des virgules, « Trésor » par défaut).
Attention à ne pas y verser les vraies sous-sections : « Culte du Dragon », « Hommes-lézards »
ou « Jour 1 » sont du contenu structurant, pas des étiquettes.

```bash
node scripts/make-journal.mjs source.md --manifest   # UUID de chaque page, sans rien écrire
node scripts/make-journal.mjs source.md --out <dossier Data/journaux-fr>
```

### Découper : un journal par scène / niveau

Le découpage utile à la table suit les **scènes**, pas les chapitres : le MJ ouvre le journal
du lieu où sont les joueurs.

| Niveau | Objet Foundry | Exemple |
|---|---|---|
| Chapitre | un journal « sommaire » qui lie les autres | `ch6-sommaire` |
| Scène / niveau | **un journal** | `naerytar-etage-2` |
| Zone | **une page** | `2A. Châtelet supérieur` |

Convention de clé : `<lieu>-<niveau>` en minuscules sans accent. La clé est le contrat — la
changer change tous les identifiants, donc tous les liens. **Une clé se fige, elle ne se
renomme pas.** Le libellé affiché (`journal:`), lui, se change librement.

---

## 🧱 Mise en forme markdown pour Foundry

| Élément | Écriture | Rendu Foundry |
|---|---|---|
| Section principale d'une page | `## Titre` | `<h1>` (remontée d'un cran, cf. plus haut) |
| Sous-section | `### Titre` | `<h2>` |
| Étiquette générique répétée | `**Trésor**` | `<strong>` — hors table des matières |
| Texte à lire à voix haute | `> texte` | citation encadrée — la convention pour le *boxed text* |
| Emphase de nom d'élément | `**Le Sanctuaire englouti.**` en tête de paragraphe | conserve le style « manuel » du module |
| Séparateur de scène | `---` | `<hr>` |
| Tables du module | table markdown | `<table>` |
| Bloc réservé au MJ | `<section class="secret">…</section>` | contenu masqué aux joueurs dans Foundry |

**Pièges d'import à connaître** :
- Certains convertisseurs markdown → HTML **échappent les crochets** (`\[\[`) et détruisent les enrichers. Si le MJ signale des jets non cliquables, le coupable est l'import, pas la traduction.
- Ne pas mettre d'enricher **dans un titre** : Foundry ne les enrichit pas de façon fiable.
- Ne pas envelopper un enricher dans du code inline (`` ` ``) : il ne serait plus interprété.
- Les liens `@UUID[…]` ne fonctionnent que si le document cible existe dans **ce** monde. Recopier un UUID venant d'un autre monde donne un lien brisé — le signaler au MJ plutôt que d'en inventer un.

---

## 📤 Format de sortie par défaut

Deux parties, dans cet ordre.

**1. Le bloc copiable** — un seul bloc de code, rien d'autre dedans :

````markdown
## <Titre de la section>

> *<Texte d'ambiance à lire à voix haute>*

**<Nom de l'élément>.** <Corps du passage, avec enrichers et liens.>
````

**2. Les notes du traducteur** — hors du bloc, courtes, seulement ce qui mérite un arbitrage :

```markdown
### 📝 Notes
- **Enrichers créés** : <n> (<liste courte>)
- **Noms propres conservés** : <liste>
- **Choix à valider** : <terme> → <traduction retenue> (alternative : <autre>)
- **À ajouter au glossaire** : <termes>
- ⚠️ <lien brisé / passage ambigu / enricher non convertible>
```

Si le MJ a demandé une version rapide, ne livrer que la partie 1.

---

## 🧪 Exemple complet

**Source fournie par le MJ :**

> **The Sunken Shrine.** A cracked stone stair descends into black water. A character who searches the archway can make a DC 14 Intelligence (Investigation) check to notice the faded sigil of Tiamat. The first creature to step onto the third stair triggers a glyph: each creature within 10 feet must make a DC 15 Dexterity saving throw, taking 4d6 cold damage on a failed save, or half as much damage on a successful one. A creature that fails by 5 or more is also knocked prone. A DC 16 Wisdom (Perception) check made before the stair is used reveals the glyph. The shrine's altar holds a @UUID[Compendium.dnd5e.items.Item.a1B2c3d4E5f6G7h8]. Cultists here serve the Cult of the Dragon (see @JournalEntry[abc123]{Cult of the Dragon}).

**Sortie :**

````markdown
## Le Sanctuaire englouti

> *Un escalier de pierre fendu plonge dans une eau noire et immobile. L'arche qui l'enjambe porte des traces de gravures, effacées par le temps et le sel.*

**Le Sanctuaire englouti.** Un personnage qui fouille l'arche peut effectuer un test [[/check intelligence investigation dc=14]] pour remarquer le sigil effacé de Tiamat. La première créature qui pose le pied sur la troisième marche déclenche un glyphe : chaque créature dans un rayon de 10 pieds doit réussir un [[/save dexterity 15]] ou subir [[/damage 4d6 cold]], la moitié en cas de réussite. Une créature qui échoue de 5 ou plus est également &Reference[prone].

Un test [[/check wisdom perception dc=16]] effectué avant d'emprunter l'escalier révèle le glyphe.

L'autel du sanctuaire porte une @UUID[Compendium.dnd5e.items.Item.a1B2c3d4E5f6G7h8]{Cape elfique}. Les cultistes présents servent le Culte du Dragon (voir @JournalEntry[abc123]{Culte du Dragon}).
````

### 📝 Notes
- **Enrichers créés** : 4 — 2 tests, 1 sauvegarde, 1 dégâts. `prone` converti en `&Reference[prone]`.
- **Nom propre traduit** : *the Sunken Shrine* → « le Sanctuaire englouti » (nom transparent, règle d'exception n°2). *Tiamat* conservé.
- **Unités** : pieds conservés (défaut Foundry). Dis-le si tu veux du métrique — 10 pi = 3 m.
- **Libellé ajouté** : `@UUID[…Item.a1B2…]` n'avait pas de libellé → ajouté `{Cape elfique}`. **Vérifie que l'UUID pointe bien vers cet objet dans ton monde.**
- **À ajouter au glossaire** : Sunken Shrine → Sanctuaire englouti · Cult of the Dragon → Culte du Dragon.
