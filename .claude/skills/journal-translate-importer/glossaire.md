# Glossaire de traduction — journal-translate-importer

Fait **autorité** sur le glossaire canonique de `reference.md`. Toujours lu avant de traduire.
Le skill **propose** des ajouts après chaque traduction ; le MJ décide. Rien n'est écrit ici sans son accord.

## Préférences (répondues une seule fois)

| Réglage | Valeur | Effet |
|---|---|---|
| Langue du Foundry du MJ | *(non répondu — défaut : français)* | FR → aucun libellé `{…}` sur les enrichers · EN → libellé français ajouté |
| Unités | **pieds / livres** *(tranché le 2026-08-13)* | Natif dnd5e, cohérent avec les grilles de scènes. Convertir en pieds les mesures métriques rencontrées dans une source déjà traduite (« 90 cm sur 90 cm » → « 3 pieds sur 3 ») |
| Monde cible | `worlds/test` — *Hoard of the Dragon Queen* | Mêmes IDs en local et sur le serveur : un UUID résolu vaut pour les deux |

## Chantier en cours — éclatement du journal anglais

Le monde contient l'**original anglais** (un seul gros `JournalEntry` « Hoard of the Dragon
Queen », une page par chapitre) et une **copie française** en construction. Cible : ne garder
que la version française, **découpée en un journal par scène / niveau**, l'original anglais
étant supprimé à la fin.

Conséquences pour toute traduction livrée d'ici là :

- Les liens `@UUID[.<pageId>#<ancre>]` **relatifs** ne survivront pas à l'éclatement (ils ne
  valent qu'à l'intérieur d'un même `JournalEntry`) → écrire les liens en `@Page[…]`
  (résolus en UUID absolus par `make-journal.mjs`), jamais en relatif.
- Une référence peut viser un journal **pas encore créé** : c'est prévu et normal, les
  identifiants sont déterministes.
- Tant que la bascule n'est pas finie, un lien vers l'original anglais reste valide — mais
  il faudra le reprendre. Le noter dans les 📝 Notes de chaque livraison.

## Termes tranchés

| Anglais | Français | Contexte / source |
|---|---|---|
| | | |
