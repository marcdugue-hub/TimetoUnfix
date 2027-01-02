# 05 — Base, Turf et gouvernance

## La Base

![Le schéma, avec la Base mise en évidence](images/mise-en-avant-base.png)

> **The Base is the group where people feel safe and at home.**

- Un groupe de **quelques personnes à quelques centaines**, organisé autour d'un ou plusieurs flux de valeur.
- Se comporte comme une **entreprise à part entière** : elle contient les compétences pour concevoir, développer et livrer. Elle peut externaliser le non-cœur de métier (infrastructure, services partagés) à d'autres Bases, **jamais son cœur de métier**.
- C'est **la maison** de chacun : sentiment de but, d'appartenance, de reconnaissance, sécurité, culture et outils partagés, perspectives de carrière.
- Raison d'être : on dit que les premières raisons de démission sont le manque de reconnaissance et d'appartenance.
- La Base **se réorganise en continu** selon les besoins de l'expérience client (la structure suit l'architecture produit) et maintient des règles minimales communes pour que le reteaming soit indolore.
- Le mot *Base* évoque l'endroit où l'on revient d'une mission.

**Règles :**

- La motivation des travailleurs est activement suivie.
- La Base a un modèle économique défini, tourné vers la valeur client.
- **Pas de middle management** : les seuls postes de management sont dans la Governance Crew.
- Taille entre une équipe et quelques centaines de personnes.

Dans le schéma : grand **cercle gris clair** à bord noir, icône **maison** et étiquette « Base » en bas.

### Les 4 types de Base

![Cartes des 4 Base Types](images/cartes-base-types.png)

Types inspirés du livre *Networked, Scaled, and Agile* (Kates, Kesler, DiMartino). Le **contour** du cercle devient de plus en plus fragmenté à mesure que le lien entre les produits se distend.

| Carte | Type | Contour | Description officielle |
|---|---|---|---|
| 115 | **Fully Integrated** | plein | Un grand produit ou service déployé et offert comme **une seule solution** (ex. un produit découpé en jeux de fonctionnalités, un par Crew, livré d'un bloc) |
| 116 | **Strongly Aligned** | tirets longs | Un ensemble de produits ou services avec **beaucoup de dépendances** entre eux |
| 117 | **Loosely Aligned** | tirets courts | Des produits ou services différents avec **peu de dépendances** entre eux |
| 118 | **Fully Segregated** | pointillés | **Plusieurs produits indépendants** et potentiellement concurrents (ex. un incubateur avec un portefeuille de startups) |

Titres FR des cartes : **Intégrée**, **Fortement alignée**, **Faiblement alignée**, **Fractionnée** (le PDF écrit « Entièrement Intégrée / Fractionnée »).

Le type de Base est discuté par la Governance Crew et a des conséquences sur le leadership et la gouvernance nécessaires.

**Conséquences de coordination** (précisions de la *Librairie de patterns* FR, [fiche 11](11-complements-librairie-patterns-fr.md)) :

| Type | Coordination |
|---|---|
| Fully Integrated | Étroite entre Crews, avec des Facilitation Crews pour gérer les dépendances |
| Strongly Aligned | Pour la cohérence des composants, sans cadence commune |
| Loosely Aligned | Un peu, pour aligner sur vision et stratégie ; une **Experience Crew** peut suivre l'expérience client entre produits |
| Fully Segregated | Aucune ; pas d'Experience Crew nécessaire |

## Le Turf

![Cartes des 4 Turf Types](images/cartes-turf-types.png)

> **A Turf is an area cultivated and protected by the same people.**

Quand une Base grossit, on peut ajouter une **couche d'organisation intermédiaire sans manager traditionnel** : le Turf. Il permet à la Base de grandir pendant que les Crews restent petites. Exemples d'aires cultivées : un produit, une machine, une maison, un quartier ; pour une équipe logicielle, c'est le code et la pile technique.

**Pourquoi c'est important :**

- **Maintenance drag** : si le Turf est trop grand, on n'arrive plus à le maintenir et on ralentit.
- **Charge cognitive** : trop de connaissance à garder en tête → on réapprend sans cesse.
- **Reteaming** : changer de Crew *à l'intérieur* d'un même Turf coûte peu ; changer *entre* Turfs entraîne une baisse temporaire de vélocité.
- Un Turf **ne doit pas avoir de manager traditionnel** (sinon : silo ou territoire de management).

**Règles :**

- Zone d'intérêt à frontière claire.
- Propriété et responsabilités clairement définies.
- Pas trop grand (on peut le cultiver), pas trop petit (assez de défi et de motivation).

Dans le schéma : **bande grise horizontale** avec une icône **barrière**, qui contient une ou plusieurs Value Stream Crews.

### Les 4 types de Turf

| Carte | Type | Icône | Description officielle |
|---|---|---|---|
| 209 | **Team of Teams** | groupe de personnes entouré d'ondes | Grande équipe (≈ 10–50 personnes) qui utilise le **reteaming** pour se réorganiser en continu en petites Crews |
| 210 | **House** | maison avec fenêtre | Grande équipe offrant **appartenance**, comme un club ou une confrérie ; confiance, respect et sécurité psychologique y sont délégués, car ils ne passent pas à l'échelle |
| 211 | **Product Area** | carré en pointillés, flèches diagonales | Partie d'un produit construite et maintenue par **le même groupe de personnes** |
| 212 | **Business Unit** | engrenage avec courbe | Groupe gérant **son propre modèle économique**, sa stratégie et ses revenus, au service d'un *job-to-be-done* |

Les Turfs permettent le « Horizontal Scaling with Turfs » : agrandir une Base sans ajouter de couche de management. La librairie FR recommande de **diviser la Base horizontalement** plutôt que d'ajouter une couche de gestion verticale.

> **Taille :** unfix.com ne donne « dix à cinquante personnes » que pour la **Team of Teams**. La librairie FR présente cette fourchette comme la taille idéale de tout Turf ; ne pas la généraliser sans confirmation.

## La gouvernance : Governance Crew et Chiefs

### Chief

> A Chief is a people manager in the Governance Crew, taking care of the business from the perspective of all stakeholders.

- Porte la **responsabilité ultime** de ce qui arrive à la Base ; il y a **plusieurs Chiefs** dans une Governance Crew.
- **Seul** type de manager de ligne : *« Only a Chief can be the line manager of people working across the Base »*.
- Le rôle de Chief **n'existe que dans la Governance Crew**, nulle part ailleurs.
- Un Chief ne rend compte qu'à un autre Chief.
- Équivalents : Tribe Lead / Chapter Lead (Spotify), Business Owner (SAFe), Business Unit Manager (traditionnel).
- Noms de postes typiques (article de blog « The unFIX Model ») : Chief Product, Chief Technology, Chief Marketing…

### Captain vs Chief vs Chair

| | Chief | Captain | Chair |
|---|---|---|---|
| Où ? | Governance Crew uniquement | Toute Crew (sauf Governance) | Un Forum |
| Manager de ligne ? | **Oui** (seul) | Non | Non |
| Rôle | Redevable de la Base | Responsable du succès de la Crew | Modère le Forum |
| Équivalent | Tribe Lead / Business Owner | CircleLead (Holacracy) | Guild Coordinator (Spotify) |

### Pourquoi ce n'est pas une matrice

D'après l'article de blog « The unFIX Model » : une seule ligne de management (les Chiefs), des Forums sans autorité sur les personnes, des Captains qui portent la valeur pendant que les Chiefs portent les personnes. Les participations multiples (Crew + Forum) ne créent donc pas de « double reporting ».

Voir aussi : [03-crews.md](03-crews.md), [06-mise-a-l-echelle.md](06-mise-a-l-echelle.md).
