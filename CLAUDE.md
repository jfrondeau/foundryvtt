# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Contexte du projet

`arthaks-table-suite` (« Arthak's Table ») est un module **Foundry VTT v14** (compat. min. v13) pour le système **dnd5e 5.x**. Il vise le jeu **en présentiel** autour d'une vraie table avec un écran partagé : les joueurs lancent leurs vrais dés, Foundry sert d'écran de jeu commun. Le module doit **aider le MJ sans lui ajouter de travail** — pilotage au clavier (pas de souris), gestion des PV minimale en combat, actions des monstres à portée de main.

Communiquer en **français**. Les commentaires (doc JSDoc en tête de chaque fichier/méthode) sont en français ; les identifiants (classes, méthodes, variables) sont en anglais.

## Commandes

- **Déployer** : `pwsh ./deploy.ps1` (déploie tous les modules du repo — la liste `$Modules` est codée en dur dans le script, **aucun argument de module**). Ajouter **`-r`** / **`-Remote`** pour viser le serveur réseau. Cible **LOCALE par défaut** — l'install Foundry de cette machine, `%LOCALAPPDATA%\FoundryVTT\Data\modules` ; le serveur est `\\192.168.68.59\foundryuserdata\Data\modules` (robocopy en miroir). **Toujours déployer les deux cibles** : `pwsh ./deploy.ps1` puis `pwsh ./deploy.ps1 -Remote`. Puis **F5 dans Foundry** pour recharger.
- **Pas de build, pas de lint, pas de tests** : ES modules purs chargés directement par Foundry. Aucune étape de compilation.
- **Foundry n'est pas lançable depuis cet environnement.** On ne peut pas vérifier l'UI en direct ici. Ne pas enchaîner de refontes non testées : instrumenter avec des logs (`makeNotify`), avancer par petits pas, ou valider en simulation. Voir la note mémoire « Vérifier l'UI, pas itérer à l'aveugle ».

## Architecture

Un **seul module** regroupe toutes les fonctionnalités sous le même `MODULE_ID = "arthaks-table-suite"` (`scripts/const.js`) — réglages, keybindings, flags et canal socket partagent ce namespace unique. Point d'entrée : `scripts/main.js` (hook `init` → `registerSettings`/`registerKeybindings` ; hook `ready` → installation des fonctionnalités hors barres puis `HideHud.apply()`, qui démarre les barres que l'audience du client n'a pas masquées).

### Les six barres flottantes

`scripts/features/{template-bar,combat-bar,token-bar,rolls-bar,control-bar,scene-bar}.js` — chacune étend `FloatingBar` (`scripts/lib/floating-bar.js`) et suit une **interface commune** : `static instance`, `static start()` idempotent, `destroy()`. Le registre déclaratif `scripts/features/registry.js` (`BARS`) associe chaque classe à un `barKey` court et un `label` (clé i18n) ; `main.js`, `settings.js` et `hide-hud.js` itèrent ce registre plutôt que de câbler chaque barre.

| `barKey` | Classe | Rôle |
|---|---|---|
| `template` | `SpellTemplateBar` | Gabarits de sort via le **« template mode » du contrôle Regions de dnd5e** (⚠️ pas de `MeasuredTemplate` : chaque gabarit est une `Region` nommée « Cercle [Nom] »… et marquée du flag `flags.<MODULE_ID>.owner`). |
| `combat` | `CombatOverlay` | Suivi de combat compact superposé à la scène ; vues Setup / Combat ; sélection + centrage caméra au changement de tour (par audience). |
| `token` | `TokenActionBar` | Actions du token sélectionné (inventaire / features / sorts), remplie dynamiquement. Portage du macro `macro/ActionBar.js`. |
| `rolls` | `RollsBar` | Capte les jets dnd5e **natifs** (messages de chat) pour se passer du chat : attaque, dégâts, sauvegardes par cible, application des PV. |
| `controls` | `ControlBar` | Remplace les **contrôles de scène natifs** (`ui.controls.activate`). |
| `scene` | `SceneBar` | Remplace la **navigation de scène native** (`scene.view()` / clic droit `scene.activate()`). |

**Remplacement d'un élément natif.** `ControlBar` et `SceneBar` déclarent une statique `replacesNativeSelector` (ex. `"#controls, #scene-controls"`). `HideHud.applyNativeReplacements()` masque automatiquement l'élément natif sur tout client où la barre tourne — pas besoin de le cocher dans la matrice de masquage. Ces barres délèguent toujours à l'**API** de Foundry (jamais un clic DOM simulé), donc elles restent fonctionnelles avec le natif masqué.

**`FloatingBar`** factorise le comportement partagé : position/minimisation persistées **par utilisateur en localStorage** (namespacées par `barKey`), glisser-déposer, chrome commun, et l'**ancrage (docking)**.

- Docking en **grille 2D par bord** : une barre colle à un **bord** (`top`/`bottom`/`left`/`right`), puis se place selon deux axes discrets — **ancre** `start`/`center`/`end` *le long* du bord, et **rangée** `row` *en profondeur* (0 = collée au bord, 1 = empilée par-dessus…). Dans une même cellule (bord, ancre, rangée) les barres coulent bout à bout par rang d'arrivée (`order`), **jamais superposées** — deux barres « bottom-center » s'empilent donc en restant centrées. Disposition = **passe globale** `FloatingBar.layoutAll()` (toute barre qui bouge la relance).
- L'orientation (h/v) est **indépendante du bord**. Le bouton ↻ a été retiré : **clic droit sur la poignée** bascule l'orientation ; **Shift + clic droit** (ou clic droit sur une barre sans orientation) ouvre le panneau de réglages.
- Le **mode table** (`tableMode`, écran TV uniquement) duplique chaque barre en copie miroir 180° au coin opposé, pour les joueurs assis en face.

### Fonctionnalités hors barres

Installées au hook `ready` par `main.js`, indépendantes de l'affichage des barres :

- **`RollsBar.installRollShortcuts()`** — court-circuite la fenêtre de configuration de jet dnd5e (fast-forward via `preUseActivity`), même quand la barre des jets n'est pas affichée.
- **`teleport.js` (`TokenTeleport`)** — touche maintenue + clic sur le plateau → déplacement instantané des tokens sélectionnés (formation conservée), via `{ animate: false, teleport: true }`. Le clic est intercepté **en phase de capture** pour devancer le lasso de Foundry.
- **`emanation-anchor.js` (`EmanationAnchor`)** — réglage monde `autoAnchorEmanation` : une émanation de sort devient une `Region` attachée au token au lieu d'un `MeasuredTemplate` à placer. ⚠️ Le seul point d'annulation propre du gabarit natif est `usageConfig.create.measuredTemplate = false` dans `dnd5e.preUseActivity` — **ne pas retourner `false` sur `dnd5e.preCreateActivityTemplate`**, dnd5e plante.
- **`shared-image.js` (`SharedImageMirror`)** — réglage monde `mirrorSharedImage` : « Afficher aux joueurs » ouvre, **sur l'écran de table uniquement**, un calque plein écran affichant l'image deux fois côte à côte, le volet de gauche pivoté à 180°. Auto-fermeture réglable, plus fermeture distante par **socket** (`module.arthaks-table-suite`, `"socket": true` dans `module.json`) quand le MJ ferme sa fenêtre.
- **`lib/token-hp.js` (`TokenHp`)** — moteur d'application des PV, source unique de vérité (barre de combat *et* raccourci « / » hors combat). Convention de saisie : `8` = dégâts, `+8` = soin, `-8` = dégâts ; passe par `actor.applyDamage` et bascule le statut « dead ».

### Keybindings

Enregistrés dans `settings.js` (`registerKeybindings`). Liés par défaut, **réservés au MJ** : « . » tour suivant, « , » tour précédent, « / » focus du champ PV de la cible. **Non liés par défaut** (à l'utilisateur de les assigner) : `templateMode`, `teleportToken` (MJ, touche *maintenue*), et un `activateControl-<control>` par contrôle de scène.

### Masquage de l'interface (HideHud)

`scripts/features/hide-hud.js` — **matrice de visibilité par audience** (réglage `hideMatrix`, **scope monde**). Le MJ configure ce que voient trois audiences : `gm` (son écran), `tv` (l'écran de table partagé — un joueur désigné par le réglage `tvUser`), `others` (les autres joueurs). Chaque client résout **son** audience (`currentAudienceKey()`) et applique la colonne correspondante. Trois sections (registre `HIDEABLE`, dans cet ordre) : **Barres** de la suite (bascule `display:none` + relayout, via `reconcileBars`), **Interface** (HUD, via feuille de style injectée `#ahh-audience-hide`), **Barre latérale et chat** (sidebar entière, saisie / barre d'édition du chat, onglets — même mécanisme CSS).

⚠️ **Stockage en « masquer », panneau en « afficher ».** `hideMatrix` mémorise ce qui est **masqué** (clé présente ⇒ masqué) ; le panneau `HideConfig` présente l'**inverse** (case cochée = élément affiché), l'inversion étant purement locale au rendu. L'API `HideHud` (`setCell`, `setGroup`, `columnFor`) reste en sémantique « masquer ».

Il n'y a **plus de réglage « Activer » par barre** : une barre tourne sur un client dès que sa colonne d'audience ne la masque pas. Une barre qui déclare `replacesNativeSelector` masque son natif d'office tant qu'elle tourne : la table `NATIVE_REPLACEMENTS` (barKey → clé de l'élément natif) relie les deux lignes du panneau, la ligne native étant alors **verrouillée** avec une explication.

⚠️ Foundry v14 : `chat-scroll` / `chat-form` sont des **classes**, pas des id.

### Réglages

`scripts/settings.js` centralise tout l'enregistrement. Les réglages propres à chaque barre sont enregistrés en **`config: false`** et présentés dans un **panneau dédié** (`scripts/lib/settings-panel.js`, `makeSettingsPanel` → `ApplicationV2` en DOM brut, sans Handlebars) ouvert par un bouton « Configurer… » (`registerMenu`, un par barre via la table `BAR_MENUS`). Ce même panneau est aussi accessible par **Shift + clic droit sur la poignée** d'une barre (`FloatingBar.openSettings`) — seul accès aux réglages quand le HUD joueur est masqué. `settings.js` contient aussi des **migrations** best-effort au hook `ready` (ancien masquage MJ localStorage → matrice ; anciens ancrages « bottom-center » → bord + orientation).

Portées : `dockMargin`, tailles et contenus de barre sont **client** ; `hideMatrix`, `tvUser`, `tableMode`, `mirrorSharedImage`, `autoAnchorEmanation` et les réglages « communs à la table » (images, init, tailles partagées) sont **monde** (écrits par le MJ, appliqués en direct via `onChange`).

### Internationalisation (i18n)

Le module est **bilingue anglais / français** via le système i18n natif de Foundry — **sans** Handlebars (le rendu DOM brut est conservé). Fichiers de langue : `lang/en.json`, `lang/fr.json`, déclarés dans `module.json` (`"languages"`). Toutes les chaînes visibles sont des **clés** sous le namespace **`ATS.`** (`ATS.settings.<clé>.name`/`.hint`, `ATS.menu.*`, `ATS.keybind.*`, `ATS.choices.*`, `ATS.panel.*.title`, `ATS.dock.*`, `ATS.orient.*`).

Deux mécanismes de résolution, à ne pas confondre :
- **Localisation automatique par Foundry** — les `name`/`hint`/`label` d'un `game.settings.register`, d'un `registerMenu`, d'un keybinding, ainsi que `window.title` d'un `ApplicationV2` : Foundry résout la clé tout seul. On met la clé, rien de plus.
- **Localisation manuelle** — tout texte construit en DOM brut (labels de `HIDEABLE`/`AUDIENCES`, tooltips de `floating-bar.js`, boutons de `HideConfig`, messages `notify.*`) : appeler `t(clé)` / `t(clé, data)` (helper de `scripts/lib/common.js`, enveloppe `game.i18n.localize`/`format`). ⚠️ Le panneau générique `settings-panel.js` **court-circuite** la localisation auto de Foundry (il lit `cfg.name`/`cfg.hint`/`choices` et les affiche directement) : il doit donc localiser lui-même via `game.i18n.localize` — d'où les appels au rendu.

Règle : **aucune chaîne visible en dur** dans le code. Ajouter une clé aux **deux** fichiers de langue. Exceptions légitimes : valeurs de données non traduisibles (ex. le défaut `"Multiattack, Spellcasting"` de `alwaysShowFeatureNames`, qui matche des noms de features dnd5e), et `title`/`description` du manifeste `module.json` (non localisables par ce mécanisme).

## Pièges connus

- **`RollsBar` est incompatible avec les modules qui remplacent les cartes de jet dnd5e.** La capture repose sur `flags.dnd5e.roll.type` du message natif. Cas confirmé : **Ready Set Roll Reforged** (`rsreforged`) — à désactiver sur le monde. Symptôme : la barre reste sur « En attente d'un jet… ».
- **Émanations** : voir l'avertissement `preCreateActivityTemplate` plus haut.
- **Gabarits de sort** : ce sont des `Region`, pas des `MeasuredTemplate`. Chercher un `MeasuredTemplate` ne donnera rien.

## Conventions du dépôt

- **DOM brut, pas de framework** : les UI (barres, panneaux, `HideConfig`) sont construites en `document.createElement`, jamais de templates Handlebars. Rester cohérent avec ça.
- **Une seule feuille de style** : `styles/main.css` (déclarée dans `module.json`).
- **Utilitaires partagés** dans `scripts/lib/common.js` : `makeNotify(tag)` → logger préfixé `[Arthak's Table · <tag>]` (`.warn` notifie aussi l'utilisateur via `ui.notifications`) ; `t(clé, data)` → i18n.
- Chaque fichier/classe/méthode publique porte une **doc JSDoc en français** expliquant l'intention.
- **Messages de commit avec les accents** français.
- Le dossier **`macro/`** contient les scripts UI autonomes d'origine (ActionBar, TemplateBar, TokenAura, TokenHp), portés dans le module — référence historique.
- `modules/examples/` est **gitignoré** : modules tiers de référence (token-action-hud, monks-common-display) pour étude, pas du code du projet.
- **Idées et reste à faire** : section `# Todo` du `README.md` à la racine.
