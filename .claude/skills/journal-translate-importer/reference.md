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

### Jets de sauvegarde

| Intention | Écriture |
|---|---|
| JS de Dextérité DD 18 | `[[/save dexterity 18]]` |
| Idem, forme longue | `[[/save dc=18 dexterity]]` |
| Au choix : Force **ou** Dextérité, DD 20 | `[[/save strength dexterity 20]]` |
| JS de concentration DD 10 | `[[/concentration 10]]` |

### Tests de caractéristique et de compétence

| Intention | Écriture |
|---|---|
| Test de compétence Nature DD 20 (carac par défaut) | `[[/check nature 20]]` |
| Test d'Intelligence (Nature) DD 20 | `[[/check intelligence nature dc=20]]` |
| Test de caractéristique pur (Dextérité DD 15) | `[[/check dexterity 15]]` |
| Perception passive 15 | `[[/check perception 15 passive]]` |

Les abréviations officielles fonctionnent (`str`, `dex`, `con`, `int`, `wis`, `cha`) mais **on écrit en toutes lettres** : c'est plus lisible pour le MJ qui relira son journal.

### Dégâts, soins, jets bruts

| Intention | Écriture |
|---|---|
| 4d6 dégâts de froid | `[[/damage 4d6 cold]]` |
| Soins 2d4+2 | `[[/heal 2d4 + 2]]` |
| Jet libre visible | `[[/r 1d100]]` |
| Jet libre caché (MJ) | `[[/gmr 1d20]]` |

### États et règles

`&Reference[prone]`, `&Reference[grappled]`, `&Reference[difficult terrain]`
→ Foundry affiche la fiche de règle au survol. Toujours préférer `&Reference[…]` à un état écrit en texte plat.

> ⚠️ Les enrichers évoluent avec les versions du système dnd5e. `[[/save]]`, `[[/check]]`, `&Reference[]` et `@UUID[]` sont stables. Pour `[[/damage]]`, `[[/heal]]`, `[[/concentration]]` et `[[/attack]]`, si le MJ signale qu'un bloc ne s'affiche pas, **le dégrader en texte simple** plutôt que d'insister.

### Le libellé français des enrichers

Foundry localise **automatiquement** l'affichage des enrichers selon la langue du client. Deux cas :

- **Foundry du MJ en français** → n'ajoute aucun libellé. `[[/save dexterity 18]]` s'affichera déjà « JS de Dextérité DD 18 ». Ajouter `{…}` ferait doublon et figerait la traduction.
- **Foundry du MJ en anglais** → ajouter un libellé : `[[/save dexterity 18]]{JS de Dextérité DD 18}`.

**Poser la question UNE fois**, à la première utilisation du skill, puis noter la réponse en tête de `glossaire.md`. Par défaut, en l'absence de réponse : **pas de libellé** (Foundry FR).

---

## 🔁 Conversion du texte plat → enricher (mode `translate_enrich`)

Les PDF de modules n'ont aucun enricher. Motifs à reconnaître dans la source anglaise :

| Source anglaise | Devient |
|---|---|
| `DC 15 Dexterity saving throw` | `[[/save dexterity 15]]` |
| `DC 15 Dexterity or Constitution saving throw` | `[[/save dexterity constitution 15]]` |
| `DC 14 Intelligence (Investigation) check` | `[[/check intelligence investigation dc=14]]` |
| `DC 12 Perception check` | `[[/check perception 12]]` |
| `passive Perception of 15 or higher` | `[[/check perception 15 passive]]` |
| `takes 4d6 fire damage` | `subit [[/damage 4d6 fire]]` |
| `regains 2d4 + 2 hit points` | `récupère [[/heal 2d4 + 2]] points de vie` |
| `is knocked prone` | `est &Reference[prone]` |
| `DC 13 Constitution saving throw against being poisoned` | `[[/save constitution 13]] contre l'état &Reference[poisoned]` |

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

## 🧱 Mise en forme markdown pour Foundry

| Élément | Écriture | Rendu Foundry |
|---|---|---|
| Titre de page / section | `## Titre` | `<h2>` |
| Sous-section | `### Titre` | `<h3>` |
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
