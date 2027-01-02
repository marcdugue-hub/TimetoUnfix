# 03 — Les Crews

![Cartes des 7 Crew Types](images/cartes-crew-types.png)

## Le pattern « Crew »

> **A Crew is a small team on a mission with a defined goal.**

- 3 à 7 personnes, qui se connaissent toutes.
- Elle existe **au moins le temps d'une mission définie** : le mot *crew* (équipage de film, de pompiers, d'avion) souligne le côté collaboratif, orienté but, borné dans le temps.
- Largement **autonome et auto-organisée** — « dans une large mesure », car la Governance Crew impose des contraintes.
- **Aucun manager de ligne dans la Crew** : personne ne décide du salaire ou de la promotion des autres. La gestion des personnes se fait dans la Base, hors des Crews.
- Peut s'appeler Scrum team, squad, feature team… peu importe : si c'est une équipe en mission, c'est une Crew.

Les membres sont « surtout dédiés » à leur Crew, mais peuvent réserver une petite part de leur semaine à un Forum.

## Le Captain

Rôle (Role Attribute) porté par **une personne par Crew** (binôme ou rotation possibles).

- Responsable du succès du travail de la Crew **du point de vue de ses parties prenantes** ; représente la Crew auprès des Chiefs et des autres.
- Peut **trancher** en cas de décision d'équipe difficile.
- **Jamais manager de ligne** de la Crew. Un Captain n'est pas un Chief.
- Équivalent approximatif : *CircleLead* en Holacracy.
- Visuellement : visage dans un anneau, étiqueté « Captain ».

## Les 7 types

La plupart des Crews d'une entreprise ordinaire devraient être des **Value Stream Crews**. Les autres types répondent à des besoins précis ; plusieurs sont inspirés (mais « pas identiques ») des types d'équipes de *Team Topologies* (Skelton & Pais).

### 001 — Value Stream Crew *(jaune-orange, graphique en barres)*

> A Value Stream Crew has end-to-end responsibility for a value stream.

- De la demande du client jusqu'à la livraison de la valeur : **aucune passation** de travail entre équipes.
- Tout ce qu'il faut pour livrer est dans son périmètre de contrôle ; négocier ou casser les dépendances relève de la Crew.
- S'appuie sur lean / agile / Kanban / Scrum — le détail est affaire de la Crew, la Governance Crew ou un Forum peut cadrer.
- Pour de gros produits, la Crew peut ne porter qu'un *job-to-be-done* ou un domaine client ; on ajoute alors des Facilitation Crews pour coordonner.
- Règles : responsabilité complète du flux ; pas de passation ; toutes les compétences nécessaires.
- Correspond à la *stream-aligned team* de Team Topologies.

### 002 — Governance Crew *(bleu, organigramme)*

> The Governance Crew is the team that sets constraints on self-organization.

- C'est l'**équipe de management** : plusieurs **Chiefs**, managers de toute la Base. Si la Base est toute l'entreprise, c'est le comité exécutif.
- Deux responsabilités : **leadership** (vision, raison d'être, modèle économique, stratégie, sentiment d'appartenance) et **gouvernance** (quelles Crews et Forums existent, qui les mène, quelles Value Stream Crews partagent une cadence…).
- Souvent la seule à signer les contrats avec salariés, clients, fournisseurs, partenaires.
- Doit **déléguer le plus possible** : « elle fixe les règles du jeu, mais le jeu est joué par tous les autres ».
- Règles : **exactement une** par Base ; définit la raison d'être ; assure la motivation des travailleurs ; est redevable aux parties prenantes externes.
- Discute aussi du **type de Base** (voir [05](05-base-turf-gouvernance.md)).

### 003 — Platform Crew *(vert, voie ferrée)*

> The Platform Crew offers shared services to everyone else in the Base.

- Services partagés : architecture, infrastructure (souvent via API), mais aussi services humains (repas, colis, conseil juridique, formation…).
- Apparaît quand une Facilitation Crew ne suffit plus à entretenir une bibliothèque de services partagés.
- Toute activité qui « retire du travail des mains des Crews et les rend plus rapides » est candidate.
- Inspirée de la *platform team* de Team Topologies.

### 004 — Facilitation Crew *(violet, logigramme)*

> The Facilitation Crew enables other Crews to get their work done.

- Aucun flux de valeur propre : elle fait en sorte que les Value Stream Crews fonctionnent bien (Scrum Masters, coachs agiles ; aussi product managers, architectes, testeurs).
- Souvent un travail à plein temps ; chaque membre peut se répartir sur plusieurs Crews.
- Inspirée (sans être identique) de l'*enabling team* de Team Topologies.

### 005 — Partnership Crew *(jaune-vert, poignée de main)*

> The Partnership Crew cares about vendors, freelancers, and gig workers.

- Quasi-jumelle de l'Experience Crew, mais tournée vers **fournisseurs, partenaires, freelances, gig workers**.
- Veille au **parcours fournisseur** de bout en bout et à ce que les Value Stream Crews optimisent le tout, pas seulement leur partie.
- « Ne laissez pas vos fournisseurs souffrir » (délais de paiement, bureaucratie…).

### 006 — Experience Crew *(rose, hibiscus)*

> The Experience Crew ensures that the customer's experience is a great one.

- Équipe « de façade » qui optimise le **parcours client** de bout en bout, à travers produits et canaux.
- Ses membres font leur travail réel dans des Value Stream Crews mais gardent un focus transverse.
- Peut être vue comme un cas particulier de Facilitation Crew.
- Règles : surveille tout le parcours client ; aide les Value Stream Crews à optimiser le tout.

### 007 — Capability Crew *(rouge / saumon, clé et tournevis)*

> The Capability Crew offers unique expertise to everyone in the Base.

- Pour des compétences **rares** (ML, cybersécurité, data…) qu'on ne peut pas répartir dans toutes les Value Stream Crews : 8 flux, 3 experts.
- Les experts travaillent **temporairement** dans les Value Stream Crews comme *guest members* (comme des consultants externes).
- Quand les experts deviennent nombreux (ex. 10 designers UX pour 10 Crews), on répartit dans les Crews et la Capability Crew devient un **Forum** UX.
- Inspirée de la *complicated-subsystem team* de Team Topologies.

## Résumé : quelle Crew pour quel besoin ?

| Besoin | Crew |
|---|---|
| Livrer de la valeur de bout en bout | Value Stream |
| Poser les règles et la direction | Governance |
| Fournir des services techniques/humains partagés | Platform |
| Aider les autres à mieux travailler | Facilitation |
| Veiller à l'expérience client globale | Experience |
| Veiller à l'expérience fournisseurs/partenaires | Partnership |
| Rendre accessible une expertise rare | Capability |

## Points de vigilance

- Les Crews ne sont **pas** des départements : pas de manager de ligne, durée liée à une mission.
- Avoir sept types **ne veut pas dire** qu'il faut tous les utiliser : tout est optionnel.
- Le modèle ne définit pas de règles de composition au-delà de celles ci-dessus ; les détails de processus sont laissés aux Crews.

Voir aussi : [04-forums.md](04-forums.md), [08-roles-et-participation.md](08-roles-et-participation.md).
