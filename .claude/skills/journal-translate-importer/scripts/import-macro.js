/**
 * MACRO FOUNDRY — importe les journaux générés par `make-journal.mjs`.
 *
 * À créer dans Foundry en macro de type « script » (MJ uniquement), puis à lancer après
 * chaque génération. Elle lit tous les `.json` d'un dossier du userdata et, pour chacun :
 *   • le journal n'existe pas → le CRÉE en conservant son `_id` (`keepId: true`) ;
 *   • le journal existe déjà  → le MET À JOUR en place (pages remplacées, id conservé).
 *
 * C'est ce `keepId` qui rend le procédé rejouable et qui fait tenir les liens croisés
 * calculés d'avance : régénérer puis relancer met le contenu à jour sans casser un seul
 * lien, et sans créer de doublon.
 *
 * ⚠️ Le clic droit → « Importer des données » de Foundry ne convient PAS ici : il conserve
 * l'`_id` de l'entrée de DESTINATION (`preserveOnImport`), donc les `@UUID` pré-calculés
 * pointeraient à côté. Il reste bon pour un journal isolé, sans liens entrants.
 *
 * Dossier attendu : `Data/<DOSSIER>` du userdata Foundry (déposé par le file picker, ou
 * copié directement dans le userdata).
 */

const DOSSIER = "journaux-fr";

const { files } = await foundry.applications.apps.FilePicker.implementation.browse("data", DOSSIER);
const jsons = files.filter((f) => f.toLowerCase().endsWith(".json"));
if (!jsons.length) return ui.notifications.warn(`Aucun .json dans Data/${DOSSIER}`);

let crees = 0;
let majs = 0;
const echecs = [];

for (const file of jsons) {
  try {
    const data = await foundry.utils.fetchJsonWithTimeout(file);
    const existant = data._id ? game.journal.get(data._id) : null;

    if (existant) {
      // diff/recursive à false : la liste de pages est REMPLACÉE, pas fusionnée — sinon les
      // pages supprimées de la source survivraient dans le monde.
      await existant.update(data, { diff: false, recursive: false });
      majs++;
    } else {
      await JournalEntry.create(data, { keepId: true, keepEmbeddedIds: true });
      crees++;
    }
  } catch (err) {
    echecs.push(`${file} — ${err.message}`);
    console.error("Import journal:", file, err);
  }
}

ui.notifications.info(`Journaux : ${crees} créé(s), ${majs} mis à jour, ${echecs.length} échec(s).`);
if (echecs.length) console.warn("Échecs d'import :\n" + echecs.join("\n"));
