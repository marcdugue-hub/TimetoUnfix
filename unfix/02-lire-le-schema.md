# 02 — Lire le schéma unFIX (la norme visuelle)

Cette fiche est la clé. Elle décrit **chaque élément graphique** du schéma officiel et son **emboîtement**.

![Modèle complet — niveau Base](images/modele-complet-base.png)

> Les descriptions ci-dessous viennent de l'observation des schémas officiels et des cartes (couleurs, formes, icônes) croisée avec le texte des pages unFIX (signification). Ce qui est **observé** et ce qui est **écrit par unFIX** est distingué en fiche 10.

## 1. Les règles générales du langage visuel

| Convention | Signification |
|---|---|
| **Couleur de remplissage = type de Crew** | Chaque type de Crew a sa couleur fixe (tableau §3). On reconnaît le type d'un coup d'œil. |
| **Icône dans un cercle = type de pattern** | Chaque pattern a une icône noire sur fond blanc dans un cercle (cartes) ; la même icône est reprise dans le schéma. |
| **Forme = nature de l'élément** | Barre horizontale arrondie = Crew de flux ; rectangle arrondi vertical = Crew transversale ; pilule à contour coloré = Forum ; grand cercle = Base ; bande grise = Turf. |
| **Contour coloré, fond blanc = Forum** | La couleur du contour reprend celle du type de Forum (rose = Technological, cyan = Business Model…). |
| **Contour plein → pointillé = intégration décroissante** | Sur les cartes de Base et d'équipe : plein = stable / intégré, tirets puis points = de plus en plus lâche ou perméable. |
| **Visage dans un anneau = rôle de leadership** | Une personne entourée d'un anneau est étiquetée **Captain** (dans une Crew) ou **Chair** (dans un Forum). Les visages sans anneau sont des membres. |
| **Badge étoilé à 8 branches = Investment Horizon** | Lettre M / I / E / D dans une étoile colorée (voir [07](07-annotations-du-schema.md)). |
| **Pastille numérotée = Lifecycle Stage** | Chiffre 1–10 avec une petite icône (voir [07](07-annotations-du-schema.md)). |
| **Pas de client dessiné** | Voulu : tout dans le modèle sert des clients/utilisateurs (FAQ). |

## 2. L'emboîtement (du plus grand au plus petit)

```
Base  ................ grand cercle gris clair, icône maison, étiquette « Base » en bas
 │
 ├─ Governance Crew .. bandeau bleu en HAUT du cercle (les Chiefs)
 │
 ├─ Turf ............. bandes grises HORIZONTALES posées sur le cercle, icône barrière
 │    └─ Value Stream Crew ... barre jaune arrondie à l'intérieur de la bande
 │
 ├─ Crews verticales . rectangles arrondis qui TRAVERSENT les bandes :
 │      Partnership (vert-jaune) · Capability (rouge/saumon, plus petite, posée entre deux bandes)
 │      Facilitation (violet) · Experience (rose)
 │
 ├─ Platform Crew .... bandeau vert en BAS du cercle
 │
 └─ Forums ........... pilules à contour coloré, au bord haut et bas, « derrière » les Crews
```

Lecture de la géométrie :

- **Les Crews sont dans la Base** : tous les éléments sont tracés à l'intérieur (ou à cheval sur le bord) du grand cercle. « Chaque personne a une Base. C'est sa maison. »
- **Les Crews « verticales » croisent les Turfs « horizontales »** : visuellement, elles coupent les bandes. *Lecture (interprétation)* : ce sont les Crews de support (Facilitation, Experience, Partnership, Capability), qui servent *plusieurs* flux de valeur, alors que les Value Stream Crews restent *dans* leur Turf. unFIX dit bien que Facilitation, Experience et Partnership ne possèdent pas de flux propre mais travaillent sur ceux des Value Stream Crews.
- **Les Forums sont dessinés en retrait**, en haut et en bas, passant derrière les Crews : ils sont le **tissu conjonctif** entre Crews (« connective tissue »), pas une couche hiérarchique.
- **La Governance Crew est tout en haut**, la Platform Crew tout en bas : elles encadrent la Base (règles du jeu en haut, services partagés en bas).

## 3. Légende des Crews

![Les 7 cartes de Crew Types](images/cartes-crew-types.png)

| Crew | Couleur | Icône | Signification (texte unFIX) |
|---|---|---|---|
| **Value Stream Crew** | jaune-orange | graphique en barres avec flèche montante | Responsabilité de bout en bout d'un flux de valeur, aucune passation de travail |
| **Governance Crew** | bleu | organigramme (1 personne au-dessus de 3) | L'équipe de management ; pose les contraintes d'auto-organisation |
| **Platform Crew** | vert | voie ferrée | Services partagés aux autres Crews de la Base |
| **Facilitation Crew** | violet / indigo | logigramme (losange, ronds, carré, flèches) | Aide les autres Crews à bien faire leur travail ; pas de flux propre |
| **Partnership Crew** | jaune-vert (citron) | poignée de main | Se préoccupe des fournisseurs, partenaires, freelances, gig workers |
| **Experience Crew** | rose / magenta | fleur d'hibiscus | Veille à ce que l'expérience client soit excellente de bout en bout |
| **Capability Crew** | rouge / saumon | clé et tournevis croisés | Offre une expertise rare à toutes les autres Crews |

Chaque carte porte aussi un **numéro** (001–007).

Détail de chaque Crew : [03-crews.md](03-crews.md).

## 4. Les personnes

- **Visages (emojis)** : une personne = un visage rond. Le schéma n'identifie pas des individus, il montre un *nombre* et des *rôles*.
- **Visage + anneau + étiquette « Captain »** : le Captain de la Crew (un seul par Crew, rotation/binôme possibles).
- **Visage + anneau + étiquette « Chair »** : le Chair d'un Forum.
- **Trois visages + « Chiefs »** dans la Governance Crew : les Chiefs.
- **Membres « invités »** : d'après unFIX, une personne d'une Capability Crew intervient temporairement dans des Value Stream Crews en tant que *guest member*. *Lecture (interprétation, non écrite sur le site)* : sur le schéma, la Capability Crew est posée à cheval sur les deux Turfs, ce qui suggère qu'elle dessert les deux.

## 5. Les zones : Turf, Forum, Base

| Élément | Forme / couleur | Icône | Sens |
|---|---|---|---|
| **Base** | grand cercle gris clair, bord noir | maison | « Le groupe où l'on se sent en sécurité et chez soi » ; entreprise autonome |
| **Turf** | bande grise horizontale | barrière / palissade | « Zone cultivée et protégée par les mêmes personnes » (produit, machine, maison, quartier) |
| **Forum** | pilule à contour coloré, fond blanc | dépend du type | « Lieu pour parler et prendre des décisions importantes » |

Voir [04-forums.md](04-forums.md) et [05-base-turf-gouvernance.md](05-base-turf-gouvernance.md).

## 6. Les annotations (optionnelles)

Le schéma peut être « chargé » d'annotations, toutes facultatives :

| Annotation | Où | Sens |
|---|---|---|
| Étoile **M / I / E / D** | à côté du nom d'une Crew | Horizon d'investissement : Maintenance / Improvement / Extension / Disruption |
| Pastille **1–10** + icône | à droite d'une barre de flux | Étape de cycle de vie du flux de valeur (ex. **5** = Stabilization, **9** = Conservation) |
| Cercle plein / pointillé + flèches longues / courtes | sur les cartes Teaming Options (pas dans le schéma complet) | Durée de vie et perméabilité de l'équipe (Steady, Dynamic, Mission, Liquid) |

Détail : [07-annotations-du-schema.md](07-annotations-du-schema.md).

## 7. Une même grammaire à chaque échelle

Aux niveaux supérieurs, le **schéma est redessiné à l'identique**, seuls les noms et les icônes d'habitants changent :

| Niveau | Habitants | Grand cercle | Bande grise | Pilules |
|---|---|---|---|---|
| Base | personnes (visages) | maison — *Base* | Turf | Forum |
| League | Bases (petites maisons colorées) | château — *League* | **Domain** | **Assembly** |
| Crowd | Leagues (petits châteaux) | stade — *Crowd* | **Realm** | **Congress** |

Les Crews deviennent des **Clusters**, puis des **Coalitions** ; la Governance Crew devient Governance Cluster, puis Governance Coalition. Détail et images : [06-mise-a-l-echelle.md](06-mise-a-l-echelle.md).

## Pour s'exercer

1. Ouvrez `images/modele-complet-base.png`.
2. Trouvez la Governance Crew, comptez les Chiefs.
3. Repérez les deux Turfs, et dans chacune la barre jaune : ce sont les deux Value Stream Crews.
4. Quelles Crews traversent les deux Turfs ? (Partnership, Facilitation, Experience.)
5. Quelles étoiles et pastilles accompagnent chaque barre jaune ? Que racontent-elles de ce flux ? (voir fiche 07)
6. Combien de Forums, de quels types ? (rose + prise USB = Technological ; cyan + escalier = Business Model.)
