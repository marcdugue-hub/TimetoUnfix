# unFIX — fiches de référence

Fiches de travail sur **unFIX**, la « bibliothèque de patterns » de conception d'organisation créée par Jurgen Appelo, et en particulier sur sa **norme visuelle** : le schéma du modèle, ses éléments graphiques, leur emboîtement et leur signification.

Sources : le site officiel <https://unfix.com> (pages du modèle, pages de patterns, cartes et schémas), consulté le 2026-10-11, **complété par** la *Librairie de patterns* FR (`Librairie_de_patterns_unFIX.pdf`, unFIX × BeTomorrow) déposée dans ce dossier — voir [11-complements-librairie-patterns-fr.md](11-complements-librairie-patterns-fr.md). Les détails sont dans [10-sources-et-limites.md](10-sources-et-limites.md).

## Par où commencer

Si vous n'avez que dix minutes : lisez **02** (comment lire le schéma), puis regardez `images/modele-complet-base.png` avec la fiche à côté.

| Fiche | Contenu |
|---|---|
| [01-vue-d-ensemble.md](01-vue-d-ensemble.md) | Ce qu'est (et n'est pas) unFIX, principes, origine, ce que le site est devenu |
| [02-lire-le-schema.md](02-lire-le-schema.md) | **La norme visuelle** : légende complète du schéma, emboîtement, conventions de couleur / bordure / icône |
| [03-crews.md](03-crews.md) | Les 7 types de Crew, le Captain, ce qui les distingue visuellement |
| [04-forums.md](04-forums.md) | Les Forums, leurs 10 types, le Chair |
| [05-base-turf-gouvernance.md](05-base-turf-gouvernance.md) | La Base et ses 4 types, les Turfs et leurs 4 types, la Governance Crew et les Chiefs |
| [06-mise-a-l-echelle.md](06-mise-a-l-echelle.md) | Le modèle fractal : Cluster, League, Crowd, Assembly, Congress, Domain, Realm… |
| [07-annotations-du-schema.md](07-annotations-du-schema.md) | Badges et annotations : Investment Horizons (M/I/E/D), Lifecycle Stages (1–10), Teaming Options |
| [08-roles-et-participation.md](08-roles-et-participation.md) | Role Attributes, Participation Levels, Time Commitments, Role Assignment |
| [09-autres-bibliotheques-de-patterns.md](09-autres-bibliotheques-de-patterns.md) | Décision, objectifs, processus & croissance, Dependency Breakers (aperçu) |
| [10-sources-et-limites.md](10-sources-et-limites.md) | Sources, glossaire EN → FR, points non vérifiés |
| [11-complements-librairie-patterns-fr.md](11-complements-librairie-patterns-fr.md) | Compléments tirés de `Librairie_de_patterns_unFIX.pdf` (FR) : définitions détaillées, Types de feedback, coquilles du PDF |

Le dossier `images/` contient les schémas et planches de cartes officiels utilisés par les fiches (voir la note de droits dans la fiche 10).

## Le modèle en une image

```
League  (château)            ← groupe de Bases ; mêmes patterns, un cran au-dessus
 └─ Base  (maison, grand cercle gris)
     ├─ Governance Crew (bleu, en haut)         ← les seuls managers : les Chiefs
     ├─ Turfs (bandes grises horizontales)
     │    └─ Value Stream Crews (barres jaunes) ← la majorité des Crews
     │         traversées par des Crews « verticales » :
     │         Partnership · Capability · Facilitation · Experience
     ├─ Platform Crew (vert, en bas)
     └─ Forums (contours colorés arrondis)      ← transversaux : on y parle et on y décide
```
