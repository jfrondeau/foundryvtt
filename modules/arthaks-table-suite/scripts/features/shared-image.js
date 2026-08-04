/**
 * Image partagée en miroir — Module Foundry VTT v14
 *
 * Quand le MJ fait « Afficher aux joueurs » sur une image (journal, tuile, art
 * d'acteur…), chaque client ouvre un `ImagePopout`. Sur l'ÉCRAN DE TABLE (le joueur
 * « TV »), une seule fenêtre orientée dans un sens n'est lisible que par les joueurs
 * d'un côté de la table. Cette fonctionnalité remplace, sur ce client uniquement, la
 * fenêtre standard par un CALQUE PLEIN ÉCRAN qui affiche l'image DEUX fois, CÔTE À CÔTE :
 * un volet de droite à l'endroit (0°) et un volet de gauche pivoté à 180°, pour les deux
 * longs côtés de la table (le côté MJ est ignoré, cf. analyse). Chaque volet occupe la
 * pleine hauteur, ce qui rend justice aux images portrait. Réutilise le geste
 * `rotate(180deg)` déjà validé pour les barres en mode table.
 *
 * Cycle de vie du calque (écran de table), trois façons de le refermer :
 *  1) `closeImagePopout` : fermeture de la fenêtre native (dont clic sur le calque, qui
 *     rappelle `app.close()`) → démontage.
 *  2) Durée : réglage monde `mirrorSharedImageDuration` (secondes) → auto-fermeture ;
 *     0 = reste jusqu'à fermeture manuelle ou distante.
 *  3) Distante : le MJ ferme SA fenêtre d'image → un message socket demande à l'écran de
 *     table de refermer le calque (contrôle depuis la vue MJ).
 * Ne touche RIEN sur les écrans MJ / autres joueurs : la fenêtre native y reste.
 *
 * Piloté par le réglage MONDE `mirrorSharedImage` (le MJ l'active pour la table). Le calque
 * ne s'applique QU'À l'audience « tv » (cf. HideHud.currentAudienceKey).
 */

import { MODULE_ID } from "../const.js";
import { makeNotify } from "../lib/common.js";
import { HideHud } from "./hide-hud.js";

const notify = makeNotify("Image partagée");

// Id du calque plein écran (un seul à la fois : une nouvelle image remplace la précédente).
const OVERLAY_ID = "ats-shared-image";

// Canal socket du module (cf. module.json « socket: true »). Sert au contrôle distant :
// le MJ ferme sa fenêtre d'image → demande à l'écran de table de refermer le calque.
const SOCKET_EVENT = `module.${MODULE_ID}`;
const ACTION_CLOSE = "closeSharedImage";

export class SharedImageMirror {
  /** Garde d'idempotence de l'installation des hooks. */
  static _installed = false;

  /** Calque plein écran actuellement monté, ou null. */
  static _overlay = null;

  /** `ImagePopout` associé au calque courant (pour le refermer proprement), ou null. */
  static _app = null;

  /** Id du minuteur d'auto-fermeture (durée), ou null. */
  static _timer = null;

  /**
   * Branche les hooks de l'`ImagePopout` et l'écoute socket (une seule fois). Appelé au hook
   * « ready ». Les hooks re-lisent le réglage et l'audience à chaque rendu : basculer le
   * réglage prend effet dès le prochain partage, sans réinstallation.
   */
  static install() {
    if (this._installed) return;
    this._installed = true;
    Hooks.on("renderImagePopout", (app, html) => this._onRender(app, html));
    Hooks.on("closeImagePopout", (app) => this._onClose(app));
    game.socket?.on(SOCKET_EVENT, (msg) => this._onSocket(msg));
  }

  /** Le réglage monde est-il actif ET ce client est-il l'écran de table ? */
  static get active() {
    return game.settings.get(MODULE_ID, "mirrorSharedImage") === true
      && HideHud.currentAudienceKey() === "tv";
  }

  /**
   * Au rendu d'un `ImagePopout` sur l'écran de table : masque la fenêtre native et monte
   * le calque miroir. Sur tout autre client (ou réglage inactif), ne fait rien.
   * @param {Application} app Instance de l'ImagePopout.
   * @param {HTMLElement|jQuery} html Élément racine rendu (AppV2 : HTMLElement).
   */
  static _onRender(app, html) {
    if (!this.active) return;
    const el = html instanceof HTMLElement ? html : (html?.[0] ?? app.element);
    const src = this._resolveSource(app, el);
    if (!src) { notify.info("aucune source d'image trouvée — fenêtre native conservée"); return; }

    // Masque la fenêtre native (on garde l'instance vivante pour caler la fermeture dessus).
    if (el) el.style.display = "none";
    this._mount(src.url, src.isVideo, app);
  }

  /**
   * À la fermeture d'un `ImagePopout` : sur l'écran de table, démonte le calque associé ;
   * sur la vue MJ, diffuse la demande de fermeture distante à l'écran de table.
   * @param {Application} app Instance fermée.
   */
  static _onClose(app) {
    if (app === this._app) { this._teardown(); return; }
    // Vue MJ : fermer sa propre fenêtre d'image referme aussi l'image sur l'écran de table.
    if (game.user.isGM && game.settings.get(MODULE_ID, "mirrorSharedImage") === true) {
      game.socket?.emit(SOCKET_EVENT, { action: ACTION_CLOSE });
    }
  }

  /**
   * Réception d'un message socket du module : ferme le calque de l'écran de table à la
   * demande du MJ. Inerte sur les clients sans calque monté.
   * @param {{ action?: string }} msg Message reçu.
   */
  static _onSocket(msg) {
    if (msg?.action === ACTION_CLOSE) this._dismiss();
  }

  /**
   * Résout l'URL du média partagé et son type. Lit d'abord le DOM rendu (robuste à travers
   * les versions de Foundry), avec repli sur les propriétés connues de l'ImagePopout.
   * @param {Application} app
   * @param {HTMLElement} el Racine rendue.
   * @returns {{ url: string, isVideo: boolean } | null}
   */
  static _resolveSource(app, el) {
    const media = el?.querySelector?.("video, img");
    if (media) {
      const url = media.currentSrc || media.src || media.getAttribute("src");
      if (url) return { url, isVideo: media.tagName === "VIDEO" };
    }
    // Replis API (selon versions) : options.src / src / image.
    const url = app?.options?.src ?? app?.src ?? app?.image;
    if (url) return { url, isVideo: /\.(webm|mp4|m4v|ogv)$/i.test(url) };
    return null;
  }

  /**
   * Monte le calque plein écran : deux volets côte à côte affichant le même média, le volet
   * de gauche pivoté à 180°. Un clic sur le calque referme l'ImagePopout (donc démonte le
   * calque via `closeImagePopout`). Arme le minuteur d'auto-fermeture si une durée est réglée.
   * @param {string} url URL du média.
   * @param {boolean} isVideo Le média est-il une vidéo ?
   * @param {Application} app ImagePopout à refermer au clic / à la durée.
   */
  static _mount(url, isVideo, app) {
    this._teardown(); // une seule image à la fois

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.append(this._makePane(url, isVideo, true), this._makePane(url, isVideo, false));
    overlay.addEventListener("click", () => this._dismiss());
    document.body.appendChild(overlay);

    this._overlay = overlay;
    this._app = app;

    // Auto-fermeture après la durée réglée (0 ou négatif = pas de minuteur).
    const seconds = Number(game.settings.get(MODULE_ID, "mirrorSharedImageDuration"));
    if (seconds > 0) this._timer = window.setTimeout(() => this._dismiss(), seconds * 1000);
  }

  /**
   * Ferme proprement l'image : referme l'ImagePopout associé (ce qui démonte le calque via
   * `closeImagePopout`), sinon démonte directement. Point d'entrée commun du clic, de la
   * durée et de la fermeture distante.
   */
  static _dismiss() {
    if (this._app) this._app.close?.();
    else this._teardown();
  }

  /**
   * Fabrique un volet (moitié d'écran) contenant le média, éventuellement pivoté à 180°.
   * @param {string} url URL du média.
   * @param {boolean} isVideo Le média est-il une vidéo ?
   * @param {boolean} flipped Volet pivoté à 180° (côté opposé de la table) ?
   * @returns {HTMLElement}
   */
  static _makePane(url, isVideo, flipped) {
    const pane = document.createElement("div");
    pane.className = flipped ? "ats-si-pane ats-si-flip" : "ats-si-pane";
    let media;
    if (isVideo) {
      media = document.createElement("video");
      media.src = url;
      media.autoplay = media.loop = media.muted = media.playsInline = true;
    } else {
      media = document.createElement("img");
      media.src = url;
    }
    pane.appendChild(media);
    return pane;
  }

  /** Démonte le calque, annule le minuteur et oublie l'ImagePopout associé. */
  static _teardown() {
    if (this._timer) { window.clearTimeout(this._timer); this._timer = null; }
    this._overlay?.remove();
    this._overlay = null;
    this._app = null;
  }
}
