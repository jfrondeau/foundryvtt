/**
 * Visibilité de l'interface — MATRICE par AUDIENCE.
 *
 * Le MJ configure, depuis son écran, ce que voient trois audiences :
 *   • MJ            : son propre écran ;
 *   • TV            : l'écran de table partagé (un joueur désigné, réglage « tvUser ») ;
 *   • Autres joueurs: tous les autres clients connectés.
 *
 * Le panneau présente trois sections, dans l'ordre de lecture utile :
 *   1. Barres    — barres flottantes de la suite, (dé)marrées selon la matrice. Certaines
 *      REMPLACENT un élément natif (cf. NATIVE_REPLACEMENTS) : tant qu'elles tournent, ce
 *      natif est masqué automatiquement, sa ligne est donc verrouillée dans le panneau ;
 *   2. Interface — éléments du HUD Foundry (navigation, contrôles, logo, hotbar…), masqués
 *      en injectant une feuille de style « #ahh-audience-hide » à partir de sélecteurs CSS ;
 *   3. Barre latérale — la sidebar entière, la saisie / barre d'édition du chat et les
 *      onglets (tout le bloc de droite, même mécanisme de feuille de style).
 *
 * ⚠️ Convention de STOCKAGE : le réglage « hideMatrix » (scope MONDE) mémorise ce qui est
 * MASQUÉ (`col[key] === true` ⇒ masqué, clé absente ⇒ visible). Le PANNEAU, lui, présente
 * l'inverse — on coche ce que l'audience doit VOIR, plus intuitif à la lecture. L'inversion
 * se fait au seul niveau de l'affichage (HideConfig) ; l'API HideHud reste en « masquer ».
 *
 * Chaque client résout SON audience (`currentAudienceKey`) et applique sa colonne.
 * NB : chat-scroll / chat-form sont des CLASSES (pas des id) en Foundry v14.
 */

import { MODULE_ID } from "../const.js";
import { BARS } from "./registry.js";
import { FloatingBar } from "../lib/floating-bar.js";
import { t } from "../lib/common.js";

/**
 * Les trois audiences, dans l'ordre d'affichage des colonnes du panneau.
 * @type {{ key: string, label: string, icon: string }[]}
 */
export const AUDIENCES = [
  { key: "gm",     label: "ATS.hide.audience.gm",     icon: "fa-solid fa-dungeon" },
  { key: "tv",     label: "ATS.hide.audience.tv",     icon: "fa-solid fa-tv" },
  { key: "others", label: "ATS.hide.audience.others", icon: "fa-solid fa-users" },
];

/**
 * Onglets de la sidebar proposés au masquage, un par entrée. Chat et Paramètres sont
 * volontairement absents : indispensables (lecture des messages à la table, accès à la
 * configuration — éviter de se verrouiller dehors).
 * @type {{ tab: string, label: string }[]}
 */
const SIDEBAR_TABS = [
  { tab: "combat",       label: "ATS.hide.tab.combat" },
  { tab: "scenes",       label: "ATS.hide.tab.scenes" },
  { tab: "placeables",   label: "ATS.hide.tab.placeables" },
  { tab: "actors",       label: "ATS.hide.tab.actors" },
  { tab: "items",        label: "ATS.hide.tab.items" },
  { tab: "journal",      label: "ATS.hide.tab.journal" },
  { tab: "tables",       label: "ATS.hide.tab.tables" },
  { tab: "cards",        label: "ATS.hide.tab.cards" },
  { tab: "macros",       label: "ATS.hide.tab.macros" },
  { tab: "playlists",    label: "ATS.hide.tab.playlists" },
  { tab: "compendium",   label: "ATS.hide.tab.compendium" },
  { tab: "dice-so-nice", label: "ATS.hide.tab.dice-so-nice" },
];

/**
 * Barres de la suite qui REMPLACENT un élément d'interface natif : `barKey` → clé de
 * l'élément natif correspondant dans HIDEABLE. Le masquage effectif est piloté par la
 * statique `replacesNativeSelector` de la barre (cf. applyNativeReplacements) ; cette table
 * ne sert qu'à relier les deux lignes du panneau (libellé « remplace… » côté barre, ligne
 * verrouillée côté natif).
 * @type {Record<string, string>}
 */
export const NATIVE_REPLACEMENTS = { scene: "navigation", controls: "sceneControls" };

/** Table inverse : clé d'un élément natif → barKey de la barre qui le remplace. */
const REPLACED_BY = Object.fromEntries(
  Object.entries(NATIVE_REPLACEMENTS).map(([barKey, itemKey]) => [itemKey, barKey]),
);

/**
 * Registre déclaratif des éléments dont la visibilité est réglable, groupés pour le panneau.
 * Chaque item porte une `key` stable et SOIT un `selector` CSS (Interface / Barre latérale,
 * masqués par feuille de style), SOIT un `bar` (barKey d'une barre de la suite, masquée en
 * détruisant son instance). Un item `{ header }` n'est pas réglable : c'est un simple
 * intertitre de section. `sub: true` décale la ligne (sous-liste). `replaces` (barres) porte
 * le libellé du natif remplacé.
 *
 * Ordre voulu : les barres de la suite D'ABORD (c'est par elles qu'on commence à composer
 * l'écran, et elles conditionnent les lignes natives verrouillées plus bas), puis le HUD,
 * puis tout le bloc barre latérale / chat / onglets regroupé (tout est lié).
 * @type {{ group: string, note?: string, items: { key?: string, header?: string, label?: string, selector?: string, bar?: string, sub?: boolean, replaces?: string }[] }[]}
 */
export const HIDEABLE = [
  {
    group: "ATS.hide.group.bars",
    note: "ATS.hide.group.bars.note",
    items: BARS.map((b) => ({
      key: `bar-${b.barKey}`,
      label: b.label,
      bar: b.barKey,
      // Renseigné seulement si la barre déclare vraiment remplacer un natif.
      replaces: b.cls.replacesNativeSelector ? NATIVE_REPLACEMENTS[b.barKey] : undefined,
    })),
  },
  {
    group: "ATS.hide.group.interface",
    items: [
      { key: "navigation",    label: "ATS.hide.item.navigation",    selector: "#navigation" },
      { key: "sceneControls", label: "ATS.hide.item.sceneControls", selector: "#controls, #scene-controls" },
      { key: "logo",          label: "ATS.hide.item.logo",          selector: "#logo" },
      { key: "players",       label: "ATS.hide.item.players",       selector: "#players, #players-active" },
      { key: "hotbar",        label: "ATS.hide.item.hotbar",        selector: "#hotbar" },
    ],
  },
  {
    group: "ATS.hide.group.sidebar",
    items: [
      { key: "sidebar",   label: "ATS.hide.item.sidebar",   selector: "#ui-right, #sidebar" },
      { key: "chatInput", label: "ATS.hide.item.chatInput", selector: ".chat-form, #chat-message, #chat-controls", sub: true },
      { key: "chatMenu",  label: "ATS.hide.item.chatMenu",  selector: "#chat-message > .menu-container", sub: true },
      { header: "ATS.hide.group.tabs" },
      ...SIDEBAR_TABS.map(({ tab, label }) => ({
        key: `tab-${tab}`,
        label,
        selector: `#sidebar-tabs menu > li:has(button[data-tab="${tab}"])`,
        sub: true,
      })),
    ],
  },
];

/**
 * Clé d'un élément → sa clé i18n de libellé (barres comprises, sous « bar-<barKey> »).
 * Sert à nommer un élément depuis une autre ligne du panneau (« remplace … »).
 * @type {Map<string, string>}
 */
const ITEM_LABELS = new Map(
  HIDEABLE.flatMap((g) => g.items).filter((i) => i.key).map((i) => [i.key, i.label]),
);

/**
 * Clés d'onglets, pour composer les valeurs par défaut sans se répéter.
 * @type {string[]}
 */
const TAB_KEYS = SIDEBAR_TABS.map((t) => `tab-${t.tab}`);

/**
 * Valeurs par défaut de la matrice (rétablies par le bouton « Rétablir les défauts ») :
 *   • MJ      — rien de masqué (écran de travail complet) ;
 *   • TV      — écran de table épuré : tout le HUD sauf la sidebar (le chat reste lisible),
 *               tous les onglets masqués, barres conservées ;
 *   • Autres  — rien de masqué (appareils personnels des joueurs, interface normale).
 * @type {{ gm: object, tv: object, others: object }}
 */
export const HIDE_DEFAULTS = {
  gm: {},
  tv: Object.fromEntries(
    ["navigation", "sceneControls", "logo", "players", "hotbar", "chatInput", "chatMenu",
      "bar-controls", "bar-scene", ...TAB_KEYS]
      .map((k) => [k, true]),
  ),
  // Barres réservées au MJ : la barre de contrôles (murs, éclairage, tuiles…) et la barre de
  // scènes (navigation entre scènes) lui sont propres — masquées par défaut pour les autres joueurs.
  others: { "bar-controls": true, "bar-scene": true },
};

export class HideHud {
  /**
   * Audience de CE client : « gm » si MJ, sinon « tv » si c'est le joueur désigné écran de
   * table (réglage « tvUser »), sinon « others ».
   * @returns {string}
   */
  static currentAudienceKey() {
    if (game.user.isGM) return "gm";
    const tv = game.settings.get(MODULE_ID, "tvUser");
    return tv && game.user.id === tv ? "tv" : "others";
  }

  /** Matrice complète { gm, tv, others } (objet vide par défaut, jamais null). */
  static matrix() {
    const m = game.settings.get(MODULE_ID, "hideMatrix");
    return m && typeof m === "object" ? m : {};
  }

  /** Colonne (map { key: true }) d'une audience donnée. Une clé présente = élément MASQUÉ. */
  static columnFor(audienceKey) {
    return this.matrix()[audienceKey] ?? {};
  }

  /**
   * La barre `barKey` tourne-t-elle pour cette audience ? Déduit de la matrice (et non de
   * `cls.instance`, qui ne renseigne que sur CE client) : le MJ peut ainsi savoir, depuis son
   * écran, qu'une barre remplace le natif sur l'écran de table.
   * @param {string} audienceKey - « gm » | « tv » | « others ».
   * @param {string} barKey - Identifiant court de la barre (cf. registry.js).
   * @returns {boolean}
   */
  static barVisibleFor(audienceKey, barKey) {
    return !this.columnFor(audienceKey)[`bar-${barKey}`];
  }

  /** Applique le masquage complet (interface + onglets + barres) pour l'audience de ce client. */
  static apply() {
    this.applyStyle();
    this.reconcileBars();
  }

  /**
   * Masquage des éléments à sélecteur (Interface + Onglets) : (re)génère la feuille de style
   * « #ahh-audience-hide » à partir de la colonne de l'audience courante. Bascule aussi la
   * classe « ahh-chat-bare » (chat isolé rendu transparent quand la saisie est masquée).
   */
  static applyStyle() {
    let style = document.getElementById("ahh-audience-hide");
    if (!style) {
      style = document.createElement("style");
      style.id = "ahh-audience-hide";
      document.head.appendChild(style);
    }

    const col = this.columnFor(this.currentAudienceKey());
    const selectors = HIDEABLE
      .flatMap((g) => g.items)
      .filter((it) => it.selector && col[it.key])
      .map((it) => it.selector);

    style.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }` : "";
    document.body.classList.toggle("ahh-chat-bare", !!col.chatInput);
    // Menu d'édition masqué : #chat-message a une hauteur figée ; sans cette classe
    // (voir main.css) les pixels du menu iraient à la saisie, pas à la conversation.
    document.body.classList.toggle("ahh-chat-menu-hidden", !!col.chatMenu);
  }

  /**
   * (Dé)marre les BARRES selon l'audience de ce client : il n'y a plus de réglage « Activer »,
   * une barre tourne ici dès que la colonne de l'audience courante ne la masque pas. Démarre
   * les barres à afficher (si pas déjà vivantes), détruit celles masquées. Idempotent : appelé
   * au démarrage et à chaque changement de matrice / de joueur TV.
   */
  static reconcileBars() {
    for (const b of BARS) {
      const hidden = !!this.columnFor(this.currentAudienceKey())[`bar-${b.barKey}`];
      if (hidden) b.cls.instance?.destroy();
      else if (!b.cls.instance) b.cls.start();
    }
    this.applyNativeReplacements();
    FloatingBar.layoutAll();
  }

  /**
   * Masquage AUTOMATIQUE des éléments d'interface natifs remplacés par une barre de la suite.
   * Une barre peut déclarer, via la statique `replacesNativeSelector`, l'élément natif qu'elle
   * reproduit (ex. la barre de contrôles remplace la colonne native `#controls, #scene-controls`).
   * Tant qu'une telle barre TOURNE sur ce client, on masque son natif — inutile de le cocher dans
   * la matrice. Recalculé à chaque réconciliation (une barre démarrée / détruite change le résultat)
   * via la feuille de style dédiée « #ats-native-replaced ». Indépendant du masquage manuel de la
   * matrice, qui reste utile là où la barre ne tourne PAS (ex. écran de table sans barre de contrôles).
   */
  static applyNativeReplacements() {
    let style = document.getElementById("ats-native-replaced");
    if (!style) {
      style = document.createElement("style");
      style.id = "ats-native-replaced";
      document.head.appendChild(style);
    }
    const selectors = BARS
      .filter((b) => b.cls.instance && b.cls.replacesNativeSelector)
      .map((b) => b.cls.replacesNativeSelector);
    style.textContent = selectors.length ? `${selectors.join(",\n")} { display: none !important; }` : "";
  }

  /**
   * Bascule une cellule de la matrice et persiste (l'onChange de « hideMatrix » ré-applique
   * sur tous les clients, d'où l'aperçu en direct).
   * @param {string} audienceKey - « gm » | « tv » | « others ».
   * @param {string} key - Clé de l'élément dans HIDEABLE.
   * @param {boolean} on - true pour masquer, false pour réafficher.
   */
  static setCell(audienceKey, key, on) {
    const m = foundry.utils.deepClone(this.matrix());
    const col = (m[audienceKey] ??= {});
    if (on) col[key] = true;
    else delete col[key];
    return game.settings.set(MODULE_ID, "hideMatrix", m);
  }

  /**
   * Bascule TOUS les éléments d'une catégorie pour une audience (toggle « tout cocher /
   * décocher » de l'en-tête de section).
   * @param {string} audienceKey - « gm » | « tv » | « others ».
   * @param {{ key: string }[]} items - Éléments de la catégorie.
   * @param {boolean} on - true pour tout masquer, false pour tout réafficher.
   */
  static setGroup(audienceKey, items, on) {
    const m = foundry.utils.deepClone(this.matrix());
    const col = (m[audienceKey] ??= {});
    for (const it of items) {
      if (on) col[it.key] = true;
      else delete col[it.key];
    }
    return game.settings.set(MODULE_ID, "hideMatrix", m);
  }

  /** Rétablit la matrice à ses valeurs par défaut (HIDE_DEFAULTS). */
  static resetDefaults() {
    return game.settings.set(MODULE_ID, "hideMatrix", foundry.utils.deepClone(HIDE_DEFAULTS));
  }
}

/**
 * Panneau de visibilité : sélecteur du joueur « TV » puis matrice audience × élément,
 * groupée en sections avec un toggle « tout cocher / décocher » par catégorie et par
 * colonne, et un bouton « Rétablir les défauts ».
 *
 * ⚠️ Une case cochée = élément AFFICHÉ (l'inverse du stockage, cf. l'en-tête du fichier) :
 * on décrit ce que chaque audience voit. L'inversion est entièrement locale à cette classe.
 *
 * Une ligne d'élément natif remplacé par une barre de la suite (navigation de scène,
 * contrôles) est VERROUILLÉE tant que cette barre est affichée pour l'audience : le natif
 * est alors masqué d'office (applyNativeReplacements), cocher la case n'y changerait rien.
 *
 * Les changements sont persistés et appliqués en direct. Rendu en DOM brut, sans template
 * Handlebars, pour rester cohérent avec le reste de la suite.
 */
export class HideConfig extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "ahh-hide-config",
    classes: ["ahh-hide-config"],
    window: { title: "ATS.menu.hide.name", icon: "fa-solid fa-eye-slash" },
    position: { width: 620, height: "auto" },
  };

  /** Petite fabrique de cellule de grille (div à classe, texte optionnel). */
  _cell(cls, text) {
    const d = document.createElement("div");
    d.className = cls;
    if (text) d.textContent = text;
    return d;
  }

  /**
   * Construit le contenu : bandeau d'aide, sélecteur du joueur TV, grille de la matrice
   * (en-tête d'audiences, puis par section un en-tête à toggles et une ligne par élément),
   * et pied avec le bouton de réinitialisation.
   * @returns {HTMLElement} Le fragment racine à insérer dans la fenêtre.
   */
  async _renderHTML() {
    const root = document.createElement("div");
    root.className = "ahh-hide-body";

    const hint = document.createElement("p");
    hint.className = "notes";
    hint.textContent = t("ATS.hide.hint");
    root.appendChild(hint);

    root.appendChild(this._buildTvSelector());

    const grid = document.createElement("div");
    grid.className = "ahh-hide-grid";
    root.appendChild(grid);

    // En-tête : cellule vide (colonne des libellés) + une par audience.
    grid.appendChild(this._cell("ahh-hide-corner"));
    for (const a of AUDIENCES) {
      const h = this._cell("ahh-hide-head");
      h.innerHTML = `<i class="${a.icon}"></i><span>${t(a.label)}</span>`;
      grid.appendChild(h);
    }

    for (const group of HIDEABLE) {
      // Ligne d'en-tête de section : nom + un toggle « tout » par audience.
      grid.appendChild(this._cell("ahh-hide-legend", t(group.group)));
      for (const a of AUDIENCES) grid.appendChild(this._buildGroupToggle(a, group));

      // Note de section, sur toute la largeur (ex. « une barre masque son natif »).
      if (group.note) grid.appendChild(this._cell("ahh-hide-note", t(group.note)));

      // Une ligne par élément réglable ; les entrées `header` sont de simples intertitres.
      for (const item of group.items) {
        if (item.header) {
          grid.appendChild(this._cell("ahh-hide-sublegend", t(item.header)));
          continue;
        }
        grid.appendChild(this._buildLabel(item));
        for (const a of AUDIENCES) grid.appendChild(this._buildCellToggle(a, item));
      }
    }

    const footer = document.createElement("div");
    footer.className = "ahh-hide-footer";
    const reset = document.createElement("button");
    reset.type = "button";
    reset.innerHTML = `<i class="fa-solid fa-rotate-left"></i> ${t("ATS.hide.reset")}`;
    reset.addEventListener("click", async () => { await HideHud.resetDefaults(); this.render(); });
    footer.appendChild(reset);
    root.appendChild(footer);

    return root;
  }

  /** Ligne « Joueur TV » : liste déroulante des utilisateurs non-MJ (+ « Aucun »). */
  _buildTvSelector() {
    const row = document.createElement("div");
    row.className = "ahh-hide-tv";

    const label = document.createElement("label");
    label.htmlFor = "ahh-tv-user";
    label.innerHTML = `<i class="fa-solid fa-tv"></i> ${t("ATS.hide.tvLabel")}`;

    const select = document.createElement("select");
    select.id = "ahh-tv-user";
    const current = game.settings.get(MODULE_ID, "tvUser") ?? "";

    const none = document.createElement("option");
    none.value = "";
    none.textContent = t("ATS.hide.none");
    none.selected = current === "";
    select.appendChild(none);

    for (const u of game.users.filter((u) => !u.isGM)) {
      const opt = document.createElement("option");
      opt.value = u.id;
      opt.textContent = u.name;
      opt.selected = u.id === current;
      select.appendChild(opt);
    }
    select.addEventListener("change", () => game.settings.set(MODULE_ID, "tvUser", select.value));

    row.append(label, select);
    return row;
  }

  /**
   * Libellé d'une ligne d'élément, avec pour une barre la mention du natif qu'elle remplace.
   * @param {object} item - Entrée de HIDEABLE.
   * @returns {HTMLElement}
   */
  _buildLabel(item) {
    const c = this._cell(`ahh-hide-label${item.sub ? " ahh-hide-sub" : ""}`);
    const name = document.createElement("span");
    name.textContent = t(item.label);
    c.appendChild(name);

    if (item.replaces) {
      const note = document.createElement("span");
      note.className = "ahh-hide-replaces";
      note.textContent = t("ATS.hide.replaces", { native: t(ITEM_LABELS.get(item.replaces)) });
      c.appendChild(note);
    }
    return c;
  }

  /**
   * Si cet élément natif est remplacé par une barre AFFICHÉE pour cette audience, renvoie la
   * clé i18n du libellé de cette barre — sa ligne est alors verrouillée (masqué d'office).
   * @returns {string|null}
   */
  _forcedBy(audienceKey, item) {
    const barKey = REPLACED_BY[item.key];
    if (!barKey || !HideHud.barVisibleFor(audienceKey, barKey)) return null;
    return ITEM_LABELS.get(`bar-${barKey}`);
  }

  /**
   * Éléments d'une catégorie réellement réglables pour cette audience : hors intertitres et
   * hors lignes verrouillées par une barre de remplacement.
   */
  _editableItems(audienceKey, group) {
    return group.items.filter((it) => it.key && !this._forcedBy(audienceKey, it));
  }

  /**
   * Toggle « tout afficher / masquer » d'une catégorie pour une audience. Coché si TOUS les
   * éléments réglables sont affichés, indéterminé si seulement certains.
   */
  _buildGroupToggle(audience, group) {
    const c = this._cell("ahh-hide-legend-toggle");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.title = t("ATS.hide.groupToggle");

    const items = this._editableItems(audience.key, group);
    const col = HideHud.columnFor(audience.key);
    const shown = items.filter((it) => !col[it.key]).length;
    cb.checked = items.length > 0 && shown === items.length;
    cb.indeterminate = shown > 0 && shown < items.length;

    cb.addEventListener("change", async () => {
      // Case cochée = tout AFFICHER, donc on masque l'inverse (stockage en « masquer »).
      await HideHud.setGroup(audience.key, items, !cb.checked);
      this.render(); // resynchronise cases et états indéterminés.
    });
    c.appendChild(cb);
    return c;
  }

  /** Case d'une cellule (audience × élément) : cochée = élément AFFICHÉ pour cette audience. */
  _buildCellToggle(audience, item) {
    const c = this._cell("ahh-hide-check");
    const cb = document.createElement("input");
    cb.type = "checkbox";

    // Natif remplacé par une barre affichée : masqué d'office, la case n'a plus de prise.
    const forcedBy = this._forcedBy(audience.key, item);
    if (forcedBy) {
      cb.checked = false;
      cb.disabled = true;
      c.classList.add("ahh-hide-forced");
      c.title = t("ATS.hide.replacedBy", { bar: t(forcedBy) });
      c.appendChild(cb);
      return c;
    }

    cb.checked = !HideHud.columnFor(audience.key)[item.key];
    cb.addEventListener("change", async () => {
      await HideHud.setCell(audience.key, item.key, !cb.checked);
      this.render(); // resynchronise les toggles « tout cocher » et les lignes verrouillées.
    });
    c.appendChild(cb);
    return c;
  }

  /** Insère le contenu construit dans la zone de fenêtre. */
  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }
}
