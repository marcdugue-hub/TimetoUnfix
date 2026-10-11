# 02 — La norme visuelle unFIX : règles d'organisation du schéma

**Cette fiche est la référence des règles visuelles.** Elle décrit chaque élément graphique (forme, couleur, taille, icône, position), leur **emboîtement**, leur **ordre de superposition** et les annotations. Chaque règle a un **identifiant** (V1, L4, A2…) pour pouvoir la citer dans une spec, un test ou une maquette.

![Modèle complet — niveau Base](images/modele-complet-base.png)

## 0. Niveau de preuve des règles

Aucune de ces règles n'est publiée par unFIX sous forme de **norme écrite** : unFIX publie des **cartes** et des **définitions**, pas une charte graphique. Les règles ci-dessous sont des **régularités observées** sur plusieurs sources concordantes. Chaque ligne porte un code de preuve :

| Code | Source | Fiche | Valeur |
|---|---|---|---|
| **K** | Le kit visuel Miro (formes, tailles, couleurs) | [15](15-kit-visuel-et-exemples.md) | forte : valeurs mesurées sur les formes |
| **E** | Les 4 exemples de schémas du kit | [15](15-kit-visuel-et-exemples.md) | forte : régularité sur 4 schémas |
| **A** | La série de 13 diapositives d'atelier | [14](14-presentation-atelier-client.md) | moyenne : un seul auteur, même kit |
| **C** | Les cartes officielles (EN/FR) | [12](12-ce-que-les-cartes-precisent.md) | forte pour couleurs et icônes de cartes |
| **O** | Le schéma officiel du modèle (`images/modele-complet-base.png`) | — | observé, non recoupé règle par règle |
| **T** | Texte écrit par unFIX | 01, 03–06 | définitions, pas de règle graphique |
| **I** | Interprétation | — | **ne pas promouvoir en exigence** |
| **P** | Convention de pratique, implicite, énoncée par le propriétaire du projet | [17](17-regles-implicites.md) | moyenne : non écrite par unFIX, **ne jamais la présenter comme un fait unFIX** |

> Une règle observée sur **K+E** est fiable pour reproduire le style. Une règle **I** sert de lecture, pas de contrainte.

## 1. Grammaire générale

| ID | Règle | Preuve |
|---|---|---|
| **V1** | Fond de planche gris très clair, **#f2f2f2**. Les Bases n'ont **pas de remplissage** propre (même couleur que la planche) | K |
| **V2** | Chaque **type de Crew** a **une couleur de remplissage fixe** (palette §2). Le type se reconnaît à la couleur et à l'icône, pas au libellé | K E C A |
| **V3** | Une Crew est un **rectangle aux coins arrondis, rempli d'un aplat uni, cerné d'un trait noir épais**, sans dégradé ni ombre | K E |
| **V4** | Une Crew porte un **libellé en haut** (type par défaut, nom propre en pratique) et **une icône** : à l'**extrémité droite** pour une barre horizontale, **en bas, centrée** pour une forme verticale ou carrée | K E |
| **V5** | L'icône garde une **taille fixe** quand la forme est redimensionnée ; l'icône reste ancrée dans son coin | K |
| **V6** | **L'orientation dit le rôle** : **horizontales** = Value Stream, Governance, Platform ; **verticales** = Facilitation, Experience, Partnership ; **bloc** (carré) = Capability | K E A |
| **V7** | Un **Forum** est une carte **blanche à double contour** (trait noir + liseré de la couleur du type), jamais un aplat coloré | K E A |
| **V8** | La Base se lit dans son **contour** : plein, longs tirets, tirets courts, pointillé (§3.1). Le type n'est en général **pas écrit** | K E A |
| **V9** | **Pas de flèches ni de connecteurs** entre les éléments : la relation est donnée par la **position et la superposition** | K E A |
| **V10** | **Le client n'est pas dessiné** (tout dans le modèle existe pour servir des clients) | T |
| **V11** | Libellés **libres** : « Management Team », « Investment Team », « Shared Services », « Guild », « Android development »… Le **type est porté par la couleur, l'icône et la forme**, non par le texte | E A |

## 2. Palette et icônes (valeurs mesurées sur le kit)

### Crews

| Type | Remplissage | Forme | Icône |
|---|---|---|---|
| **Value Stream Crew** | **#fad45a** | barre horizontale | graphique en barres + flèche montante |
| **Governance Crew** | **#5abdfa** | barre horizontale | organigramme (1 au-dessus de 3 personnes) |
| **Platform Crew** | **#5afa84** | barre horizontale | voie ferrée |
| **Facilitation Crew** | **#715afa** | barre verticale | logigramme (losange, cercle, carré, flèches) |
| **Experience Crew** | **#fa5ad0** | barre verticale | hibiscus |
| **Partnership Crew** | **#e7fa5a** | barre verticale | poignée de main |
| **Capability Crew** | **#fa5a5a** | carré arrondi | clé et tournevis croisés |

Contour de toute Crew : **noir #000000**. Libellé et icône **noirs**, sauf Facilitation et Capability dont le libellé est **blanc** (fond foncé / saturé).

### Forums (liseré extérieur + icône teintée)

| Type | Liseré / icône | Icône |
|---|---|---|
| Regional | **#c3fdbb** | globe |
| Functional | **#fdedbb** | rouleau de peinture |
| Market | **#bbe4fd** | étal de marché |
| Technological | **#fdbbec** | câble USB |

Les six autres types de Forum n'existent pas dans le kit ; leurs couleurs de **cartes** sont en [04](04-forums.md) (le liseré du schéma semble reprendre, en version **pastel**, la couleur du cadre de la carte).

### Autres éléments

| Élément | Couleur | Icône |
|---|---|---|
| **Turf** | remplissage **#d9d9d9**, bordure **#bfbfbf**, **angles droits** | barrière (palissade) |
| **Base** | contour noir, pas de remplissage | maison (en bas, à cheval sur le contour) |
| **Avatar** | disque **blanc** + émoji jaune (**#ffb02e**) | — |
| **Avatar « tête »** | disque **gris clair** (≈ #d8d8d8) + **double contour** | — |

## 3. Géométrie et proportions (kit, en points)

| Élément | Dimensions | Rapport |
|---|---|---|
| Barre horizontale (Value Stream, Governance, Platform) | **44** de haut ; longueurs **303 / 452 / 598** | 1 : 1,5 : 2 ; élancement ≈ 7 à 14 |
| Barre verticale (Facilitation, Experience, Partnership) | **56** de large ; hauteurs **189 / 266 / 359** | 1 : 1,4 : 1,9 |
| Capability Crew | **104 × 98**, **136 × 128**, **177 × 166** | ≈ 1,07 (presque carré) |
| Tuile d'icône (légende) | ≈ **78–82** de côté | carré, angles arrondis |
| Forum | horizontal **278 × 64** ; vertical **143 × 226** ; carré **143 × 156** | 4,3 / 0,63 / 0,91 |
| Turf | **594 × 112**, **393 × 112**, **220 × 162** | 5,3 / 3,5 / 1,35 |
| Base (3 tailles) | **222 × 214**, **179 × 173**, **150 × 144** | ≈ 1,04 (cercle très légèrement large) |

Ces tailles sont celles du kit, **non normalisées par unFIX** ; seuls les **rapports** et l'**orientation** semblent significatifs.

### 3.1 Contour des Bases

| Type | Contour | Preuve |
|---|---|---|
| Fully Integrated | trait **plein** | K E C A |
| Strongly Aligned | **longs tirets** | K E C A |
| Loosely Aligned | **tirets courts** | K E C |
| Fully Segregated | **pointillé** | K E C |

Libellé de la Base en **deux lignes, centré en haut** ; maison en **bas, centrée**, posée **sur** le contour.

## 4. Composition d'un schéma de Base

### 4.1 Ordre de superposition (du fond vers l'avant)

| Rang | Élément | Preuve |
|---|---|---|
| 1 | Planche (#f2f2f2) | K |
| 2 | **Contour de la Base** + maison | K E A |
| 3 | **Forums** (cartes blanches, « tissu conjonctif ») | E A |
| 4 | **Turf** (bande grise) | E |
| 5 | **Value Stream Crews** (barres jaunes), y compris leur « talon » qui dépasse | E A |
| 6 | **Governance** (haut) et **Platform** (bas), qui recouvrent le contour de la Base | E A |
| 7 | **Capability Crews** (carrés) et **Crews verticales** (Facilitation, Experience, Partnership) : toutes **au-dessus des flux** ; leur ordre relatif n'est pas observé (elles ne se recouvrent pas dans les exemples) | E A |
| 8 | Avatars, étoiles d'horizon, pastilles de cycle de vie | E A |

Conséquence visible (**A**) : une Crew verticale posée à gauche **masque** le début du libellé des barres qu'elle croise (« …e Stream Crew »).

### 4.2 Positions

| ID | Règle | Preuve |
|---|---|---|
| **L1** | **Governance en haut**, **Platform en bas** : elles bordent le groupe des flux. Governance est **plus étroite** que les flux ; Platform peut être **pleine largeur** | E A |
| **L2** | Les flux sont des **barres empilées verticalement**, alignées à gauche, de **longueur égale** dans un même ensemble | E A |
| **L3** | **Les flux dépassent du cercle de la Base** à gauche et à droite : l'extrémité de chaque barre est **hors du contour** | E A |
| **L4** | **Partnership à gauche**, **Experience à droite**, en barres verticales qui **traversent tous les flux concernés**. Les extrémités des flux restent visibles au-delà | E A |
| **L5** | **Facilitation** est une barre verticale **au milieu** des flux. Elle peut descendre jusqu'à la Platform (A) ou s'arrêter dans les flux (E) | E A |
| **L6** | **Capability** : un **carré posé sur les flux**, à cheval sur **1 à tous** les flux ; **plusieurs Capability** autorisées | E A |
| **L7** | **Forum** : forme **haute**, plusieurs Forums **côte à côte**, **derrière** les flux, **dépassant au-dessus et au-dessous** ; l'icône est **en bas** | E A |
| **L8** | **Turf** : bande grise **derrière** les barres, **regroupant 1 ou plusieurs flux** ; nom propre en haut, barrière en bas. **Facultatif** (absent de 2 exemples sur 4) | E |
| **L9** | **Pile** : **2 ou 3 barres décalées** = **plusieurs équipes du même genre** (non détaillées individuellement) | E |
| **L10** | La **Platform recouvre en partie la maison** de la Base quand elle est en bas | E A |
| **L11** | **Il n'y a pas de rang d'ordre entre Forums, ni entre Crews verticales** : leur ordre horizontal est libre | E A |

### 4.3 Construction progressive (atelier)

Ordre de pose qu'utilise la série d'atelier (A) : **Base (type d'abord) → Value Stream Crews → Governance → Partnership → Experience → Capability → Platform → Forums + Facilitation → personnes**. C'est un ordre **pédagogique**, pas une règle du modèle.

## 5. Personnes

| ID | Règle | Preuve |
|---|---|---|
| **P1** | Une personne = **un avatar rond** (émoji) sur disque **blanc**. L'image est libre en pratique (photo, illustration) : voir **H1** et **H2** dans [17](17-regles-implicites.md) | K E A (+P) |
| **P2** | La personne qui porte le **rôle de tête** de l'équipe est marquée par un **disque gris à double contour** : en général **un par Crew ou Forum**. Dans la Governance Crew, **tous** peuvent l'être (Chiefs) | K E (+I) |
| **P3** | Les avatars sont **alignés dans la barre**, après le nom et les étoiles, à **espacement régulier** ; dans une barre verticale, **empilés au milieu**, entre le libellé et l'icône | E A |
| **P4** | **Un même avatar peut apparaître dans plusieurs Crews** (une personne = plusieurs appartenances) | A |
| **P5** | Les **prénoms** sont écrits **sous** l'avatar quand on nomme la direction | A |
| **P6** | Aucune étiquette « Captain »/« Chair » n'est présente dans les exemples : le rôle se lit au **marquage gris**, pas à un libellé | K E |

## 6. Annotations (facultatives)

| ID | Règle | Preuve |
|---|---|---|
| **A1** | **Étoile à 8 branches** = Investment Horizon : **M #c20606** (rouge) · **I #c29506** (or) · **A #1cc206** (vert, « E » sur les cartes) · **D #0633c2** (bleu) ; lettre **blanche**, contour **noir** | K E C |
| **A2** | Étoiles **à gauche de la barre**, juste après le nom ; **plusieurs étoiles** sur une même Crew = effort réparti (« I » + « A », « M » + « I ») | E |
| **A3** | **Pastille de cycle de vie** = **disque foncé** avec le **numéro** en blanc et une **petite icône ronde blanche** collée au bord du disque (en bas à gauche dans E1, E4 ; en bas à droite pour la pastille 4 de E2) | E |
| **A4** | Couleurs des pastilles (observées) : **1 #610348** · **2 #580361** · **3 #100361** · **4 #033d61** · **7 #0e6103** · **8 #566103** ; 5, 6, 9, 10 non observées | E |
| **A5** | Icônes des pastilles : 1 ampoule · 2 loupe · 3 visioconférence · 4 fiole · 7 billets · 8 globe (5 balance, 9 rythme cardiaque, d'après le schéma officiel) | E O |
| **A6** | **Placement des pastilles** : au **bord du Turf ou du groupe de flux** concerné (à gauche dans E1 et E4, en bas à droite dans E2) ; **plusieurs pastilles** (1+2, 3+4) pour une ligne qui chevauche des stades | E |
| **A7** | **Teaming Options, Participation Levels, Time Commitments** : portés par des **cartes**, **pas dessinés** dans le schéma | K E |

## 7. Fractal : une Base à l'intérieur d'une Base

| ID | Règle | Preuve |
|---|---|---|
| **F1** | Une **maison** posée dans (ou sur) une barre de flux signifie que **ce flux est lui-même une Base** | A |
| **F2** | On peut **sortir** cette Base du cercle et la redessiner à côté, avec son **propre contour** (donc son propre type de Base) | A |
| **F3** | Aux niveaux supérieurs, **la même grammaire** est répétée : League (château) et Crowd (stade), avec Cluster, Domain, Assembly… ([06](06-mise-a-l-echelle.md)) | O T |
| **F4** | Variante pratiquée : une Base qui appartient à une autre Base se dessine en **petit rond avec une maison et son nom en dessous**, son détail étant dans une Base séparée. Voir **B4** dans [17](17-regles-implicites.md) | P |

## 8. Ce qui n'est PAS établi

À ne pas inventer :

- **Aucune règle de taille absolue** : le kit propose 3 tailles, rien n'impose une taille.
- **Aucune règle d'espacement** (marges, alignement des avatars) n'est écrite.
- **Aucune contrainte de nombre** d'avatars par barre, de barres par Turf ou de Forums par Base.
- **Pas de mapping** entre la longueur d'une barre et la taille de l'équipe.
- **La variante d'avatar « contour noir épais »** du kit n'a pas de signification établie.
- **Les couleurs des cartes** (mosaïques) ne sont pas celles des formes de schéma : les formes utilisent des **aplats**, les cartes des **motifs**.
- **Les 6 autres Forum types** n'ont pas de forme dans le kit.
- **Les règles L1–L11** décrivent la **mise en page habituelle**, pas une obligation du modèle : unFIX rappelle que **tout est optionnel**.
- **Le chevauchement de deux Bases** n'est ni interdit ni décrit par unFIX. La pratique l'évite par défaut ; voir **B1 à B3** dans [17](17-regles-implicites.md) (preuve P, non écrite par unFIX).

## 9. Légende des Crews (rappel de sens)

![Les 7 cartes de Crew Types](images/cartes-crew-types.png)

| Crew | Signification (texte unFIX) |
|---|---|
| **Value Stream** | Responsabilité de bout en bout d'un flux de valeur, aucune passation de travail |
| **Governance** | L'équipe de management ; pose les contraintes d'auto-organisation |
| **Platform** | Services partagés aux autres Crews de la Base |
| **Facilitation** | Aide les autres Crews à bien faire leur travail ; pas de flux propre |
| **Partnership** | Se préoccupe des fournisseurs, partenaires, freelances, gig workers |
| **Experience** | Veille à ce que l'expérience client soit excellente de bout en bout |
| **Capability** | Offre une expertise rare à toutes les autres Crews |

Détail de chaque Crew : [03-crews.md](03-crews.md). Numéros de cartes : 001–007.

## 10. Pour s'exercer

1. Ouvrez `images/kit/exemple-2-microservices-strongly-aligned.png`.
2. Quel type de Base ? (longs tirets → Strongly Aligned.)
3. Où est la Governance Crew ? la Platform ? (haut, bas : L1.)
4. Quelles Crews sont à gauche et à droite ? (Supplier = Partnership, Customer = Experience : L4.)
5. Que signifient « Imports / Exports » et « Email Campaigns » ? (deux Turfs nommés : L8.)
6. Que représentent les étoiles et pastilles de l'équipe « Email » ? (D = Disruption ; 4 = Validation : A1, A5.)
7. Les barres jaunes dépassent-elles du cercle ? (oui : L3.)
