# unFIX — fiches de référence

Fiches de travail sur **unFIX**, la « bibliothèque de patterns » de conception d'organisation créée par Jurgen Appelo, et en particulier sur sa **norme visuelle** : le schéma du modèle, ses éléments graphiques, leur emboîtement et leur signification.

Sources : le site officiel <https://unfix.com> (pages du modèle, pages de patterns, cartes et schémas), consulté le 2026-10-11, **complété par** la *Librairie de patterns* FR (`Librairie_de_patterns_unFIX.pdf`, unFIX × BeTomorrow) déposée dans ce dossier — voir [11-complements-librairie-patterns-fr.md](11-complements-librairie-patterns-fr.md). Les détails sont dans [10-sources-et-limites.md](10-sources-et-limites.md).

## Par où commencer

Si vous n'avez que dix minutes : lisez **02** (comment lire le schéma), puis regardez `images/modele-complet-base.png` avec la fiche à côté.

| Fiche | Contenu |
|---|---|
| [01-vue-d-ensemble.md](01-vue-d-ensemble.md) | Ce qu'est (et n'est pas) unFIX, principes, origine, ce que le site est devenu |
| [02-lire-le-schema.md](02-lire-le-schema.md) | **La norme visuelle** : règles V/L/P/A/F numérotées, palette hex, proportions, ordre de superposition, niveau de preuve |
| [03-crews.md](03-crews.md) | Les 7 types de Crew, le Captain, ce qui les distingue visuellement |
| [04-forums.md](04-forums.md) | Les Forums, leurs 10 types, le Chair |
| [05-base-turf-gouvernance.md](05-base-turf-gouvernance.md) | La Base et ses 4 types, les Turfs et leurs 4 types, la Governance Crew et les Chiefs |
| [06-mise-a-l-echelle.md](06-mise-a-l-echelle.md) | Le modèle fractal : Cluster, League, Crowd, Assembly, Congress, Domain, Realm… |
| [07-annotations-du-schema.md](07-annotations-du-schema.md) | Badges et annotations : Investment Horizons (M/I/E/D), Lifecycle Stages (1–10), Teaming Options |
| [08-roles-et-participation.md](08-roles-et-participation.md) | Role Attributes, Participation Levels, Time Commitments, Role Assignment |
| [09-autres-bibliotheques-de-patterns.md](09-autres-bibliotheques-de-patterns.md) | Décision, objectifs, processus & croissance, Dependency Breakers (aperçu) |
| [10-sources-et-limites.md](10-sources-et-limites.md) | Sources, glossaire EN → FR, points non vérifiés |
| [11-complements-librairie-patterns-fr.md](11-complements-librairie-patterns-fr.md) | Compléments tirés de la *Librairie de patterns* FR : définitions détaillées, Types de feedback, coquilles du PDF |
| [12-ce-que-les-cartes-precisent.md](12-ce-que-les-cartes-precisent.md) | Ce que le matériel de formation précise ou corrige (chapeaux des rôles, jauges, numérotation, vocabulaire FR/EN) |
| [13-team-identity-starter-kit.md](13-team-identity-starter-kit.md) | Le plateau Miro « Team Identity Starter Kit » : 21 champs, 7 niveaux d'application |
| [14-presentation-atelier-client.md](14-presentation-atelier-client.md) | Lecture de la série de 13 diapositives : la construction progressive du schéma en atelier, et ce qu'elle révèle de la méthode |
| [15-kit-visuel-et-exemples.md](15-kit-visuel-et-exemples.md) | Le kit visuel Miro (formes, tailles, avatars) et 4 exemples de schémas, un par type de Base |
| [16-unfix-et-autres-cadres.md](16-unfix-et-autres-cadres.md) | Correspondance unFIX ↔ SAFe (provisoire) |
| [17-regles-implicites.md](17-regles-implicites.md) | Règles implicites de la pratique (niveau de preuve **P**) : les Bases ne se chevauchent pas, empreinte d'une Base, Base imbriquée en petit rond, image d'avatar libre (smiley, photo) |
| [cartes/README.md](cartes/README.md) | **Collection de 82 cartes EN / FR** avec textes transcrits |

Le dossier `images/` contient les schémas et planches de cartes officiels utilisés par les fiches ; `cartes/` contient la collection de cartes EN/FR ; `export_miro/` conserve les fichiers sources déposés (voir la note de droits dans la fiche 10).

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
