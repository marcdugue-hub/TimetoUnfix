# 11 — Compléments : la « Librairie de patterns unFIX » (unFIX × BeTomorrow)

Fiche issue du fichier `Librairie_de_patterns_unFIX.pdf` (aujourd'hui dans `export_miro/`). Elle dit **ce que ce document apporte de plus** que les fiches 01–10 (construites à partir de unfix.com) et reprend le contenu qui n'avait pas encore de place.

## 1. Le document

| | |
|---|---|
| Titre | *Librairie de patterns* — « unFIX × BeTomorrow » |
| Langue | Français (traduction/synthèse des cartes unFIX) |
| Format | 35 pages : 33 pages de contenu (1 page = 1 jeu de patterns) + 2 pages de synthèse — p. 3 (affiche d'ensemble) et p. 25 (sommaire, en paysage) |
| Poids | ≈ 308 Mo (images haute résolution) |
| Licence | Badge **CC BY-NC-SA** (Attribution – Pas d'usage commercial – Partage dans les mêmes conditions) en p. 3 ; version non précisée |
| Structure d'une page | *Utilité* → *Description / Principes clés* → cartes une à une avec leur définition → parfois *Recommandations* |

**Lecture technique :** l'extraction texte du PDF est brouillée par la mise en page en « affiche » ; ce qui suit a été lu **page par page sur le rendu visuel**.

### Organisation en familles (p. 3 et 25)

| Famille | Jeux (titre FR) | Équivalent EN |
|---|---|---|
| **Structure** (6) | Types de Base · Types de forum · Types de zones · Types d'équipes · Mise à l'échelle · Brises-dépendances | Base Types · Forum Types · Turf Types · Crew Types · Self-Similar Scaling · Dependency Breakers |
| **Coopération** (5) | Compositions d'équipe · Assignation des rôles · Engagements temporels · Niveaux de participation · Attributs de rôle | Teaming Options · Role Assignment · Time Commitments · Participation Levels · Role Attributes |
| **Décision** (4) | Niveaux de délégation · Moments de collaboration · Méthodes de décision · Options de vote | Delegation Levels · Collaboration Moments · Decision Methods · Voting Options |
| **Setup d'objectifs** (9) | Dimensions stratégiques · Sens et raison d'être · Paris et Objectifs · Granularité des travaux · Valeurs comportementales · Vision de l'Expérience · Déclencheurs de routines · Mesures et métriques · Dimension des objectifs | Strategic Dimensions · Meaning and Purpose · Bets and Objectives · Initiatives and Work Items · Behavioral Values · Vision of Experience · Habit-Forming Triggers · Measures and Metrics · Goal-Setting Aspects |
| **Process & croissance** (8) | Innovation Vortex · Contrainte de planification · Motivation · Horizon d'investissement · Flux de valeur · Liste et backlog · Options de financement · Étapes du cycle de vie | Innovation Vortex · Planning Constraints · Human Drives · Investment Horizons · Value Streams · Queues and Backlogs · Funding Options · Lifecycle Stages |
| **Add-on** (1) | Types de feedback | *(absent de unfix.com — voir §5)* |

## 2. Verdict : ce que le PDF apporte à la base

| Apport | Avant (fiches 01–10) | Désormais |
|---|---|---|
| **Définitions des 20 Dependency Breakers** | seuls les noms | définies dans [09](09-autres-bibliotheques-de-patterns.md) |
| **Numérotation des Participation Levels** | seuls Leader = 5 et Regular = 2 confirmés | **0 à 5**, tous confirmés — voir [08](08-roles-et-participation.md) |
| **Définitions des jeux « objectifs » et « process »** | noms + une ligne de sens | description complète, exemples, grilles (§4) |
| **Niveaux de délégation numérotés 1 → 7** et formules de décision | liste de noms | §3.3 |
| **Types de feedback** | absents | §5 (nouveau jeu) |
| **Vocabulaire FR** de l'ensemble des cartes présentées | glossaire EN → FR partiel | titres FR donnés jeu par jeu au §3 |
| **Recommandations de conception** (liens forts/faibles, éviter la couche managériale, etc.) | partielles | intégrées en [04](04-forums.md) et [05](05-base-turf-gouvernance.md) |
| **Mise en page « bibliothèque »** (5 familles + add-on) | 5 familles issues du site | confirmée, avec un jeu en plus |

**Ce qui ne bouge pas :** la structure (Crews, Forums, Base, Turfs, échelle), les définitions et les règles des fiches 03–06 sont **confirmées** par le PDF (mêmes types, mêmes descriptions, même absence de manager de ligne hors Governance Crew). Le PDF ne contient **pas** le schéma complet du modèle ni sa légende (voir fiche 02).

## 3. Compléments par famille

### 3.1 Structure

**Types de Base — conséquences de coordination** (absentes du site) :

| Type | Coordination nécessaire |
|---|---|
| Entièrement Intégrée | Étroite, pour opérer comme un tout ; Crews de facilitation pour gérer les dépendances |
| Fortement Alignée | Pour assurer la cohérence des composants, sans cadence commune |
| Faiblement Alignée | Un peu, pour aligner les produits sur vision et stratégie ; **Experience Crew** possible pour suivre l'expérience client entre produits |
| Entièrement Fractionnée | Aucune ; produits indépendants ou concurrents ; pas d'Experience Crew |

*Recommandations :* l'expansion d'une Base peut passer par League ou Crowd ; l'expérience employé vaut l'expérience client ; pas de management intermédiaire, sauf la Governance Crew.

**Types de forum.** Principe clé : dans un réseau, les **Crews sont les liens forts** et les **Forums les liens faibles**. Un Forum s'anime avec un **Chair**, pas un manager ; l'alignement vertical est vu comme une entrave à l'adaptabilité. Titres FR : Régional · Produit · Organisationnel · Marché · Fonctionnel · **Expérience utilisateur** (= Customer Journey) · **Canal de distribution** (= Channel) · Technologique · Saisonnier · Business Model.

**Types d'équipes.** Titres FR des cartes : *Chaîne de valeur* (Value Stream), *Gouvernance*, *Plateforme*, *Facilitation*, *Partenariats*, *Expérience client*, *Spécialistes* (Capability). La Governance Crew y est dite « seule à signer des contrats légaux ». Préférence pour des Crews de petite taille (3 à 7).

**Types de zones (Turfs).** Titres FR : *Business Unit*, *Domaine Produit* (Product Area), *Maison* (House), *Équipe d'équipes* (Team of Teams). À éviter : ajouter une couche de gestion verticale dans la Base ; diviser plutôt **horizontalement**. Un Turf trop grand → « traînée de maintenance » et charge cognitive.

> ⚠ Le PDF avance une **taille idéale de « dix à cinquante personnes »** pour un Turf. Sur unfix.com, cette fourchette n'apparaît que pour la **Team of Teams**. À ne pas généraliser.

**Mise à l'échelle.** Titres FR : Cluster · Assemblée · Coalition · Congrès · **Fédération** (= Crowd) · **Ligue** (= League) · Domaine · **Royaume** (= Realm). Le PDF répète que ces patterns sont « principalement théoriques » (« pas pour montrer comment cela a été fait, mais comment cela pourrait l'être »).

**Brises-dépendances.** Voir le tableau complet des 20 dans [09](09-autres-bibliotheques-de-patterns.md). Principe : l'idéal est que tout ce dont une Crew a besoin soit sous son contrôle ; **l'autonomie complète est une illusion**, le but est de minimiser les dépendances **nuisibles**.

### 3.2 Coopération

**Compositions d'équipe** — deux axes explicites :

```
Permanence (élevée)   ↑  équipes pérennes
        Stable        |        Dynamique
 (membres rarement    |   (équipe durable,
  changés)            |    membres qui changent)
 ←── Perméabilité faible ─────── Perméabilité élevée ──→
        À mission     |        Fluide
 (courte durée,       |   (courte durée,
  membres stables)    |    membres changeants)
Permanence (faible)   ↓  équipes éphémères
```

Message du PDF : le reteaming fréquent est « souvent redouté » pour son effet sur le débit, mais c'est une **stratégie sous-utilisée** qui peut améliorer l'expérience des employés. (En [07](07-annotations-du-schema.md), mêmes quatre cartes, mêmes symboles.)

**Assignation des rôles.** Titres FR : Sélection · Auto-sélection · Compétition · Accréditation · Élection · Rotation · Aléatoire.

**Engagements temporels.** Titres FR : **Fixe** · **Flexible** · **Temporaire** · **Intermittent**. Icônes sur les cartes : rectangle (fixe), onde (flexible), segment à deux extrémités (temporaire), zigzag (intermittent). Le PDF les pose comme point de départ d'une discussion sur les heures fixes par jour/semaine/mois, les durées et l'astreinte.

**Niveaux de participation** — numérotation officielle (cartes) :

| N° | FR (carte) | EN | Rôle dans la décision |
|---|---|---|---|
| **5** | **Meneur** | Leader | Majeur, parfois décisif |
| **4** | Contributeur | Contributor | Actif et essentiel, pleins droits |
| **3** | Participant | Attendee | Mineur ou optionnel, droits limités |
| **2** | Adhérent *(« Régulier » dans le texte d'intro)* | Regular | Aucun rôle actif, droits très limités |
| **1** | Visiteur | Visitor | Aucun |
| **0** | Étranger | Stranger | Ni impliqué ni intéressé |

**Attributs de rôle (FR)** : Chef (Chief) · Capitaine (Captain) · **Coordinateur** (Chair) · **Facilitateur** (Enabler) · Scribe · **Émissaire** (Envoy) · Agent · Guide · Producteur · Directeur · **Gourou** (Guru) · Créateur · **Interprète** (Performer) · **Sage** (Maven) · **Gardien** (Custodian) · Inspecteur. Même contenu que la fiche 08 ; le PDF précise que ce ne sont **pas des intitulés de poste** et qu'ils sont combinables et tournants.

### 3.3 Décision

**Niveaux de délégation** (1 = le manager décide, 7 = délégation complète) :

| N° | EN | FR (carte) | Formule de la carte | Sens |
|---|---|---|---|---|
| 1 | Tell | **Annoncer** | « Je décide puis communique » | Vous décidez pour les autres et pouvez expliquer |
| 2 | Sell | **Vendre** | « Je les rallie à ma décision » | Vous décidez en cherchant à les convaincre |
| 3 | Consult | **Consulter** | « Je les consulte puis je décide » | Vous sollicitez des avis avant de décider |
| 4 | Agree | **S'entendre** | « Nous décidons ensemble » | Discussion avec toutes les parties, consensus ou décision collective |
| 5 | Advise | **Conseiller** | « Je les conseille et ils décident » | Vous offrez votre opinion ; la décision leur appartient |
| 6 | Inquire | **S'informer** | « Je m'informe sur leur décision » | Ils décident d'abord ; vous demandez à être convaincu |
| 7 | Delegate | **Déléguer** | « Je délègue totalement » | Vous n'avez même pas besoin de connaître les détails |

Sur les cartes, la silhouette du manager rétrécit et celle de l'équipe grandit d'un niveau à l'autre. Adapté de Management 3.0.

**Moments de collaboration (16)** — titres FR et sens :

| EN | FR | Les participants… |
|---|---|---|
| Introduction | Session de présentation | apprennent à se connaître pour préparer la collaboration |
| Team-Building | Session de team building | améliorent leur collaboration par des exercices de lien |
| Sense-Making | Session d'exploration | explorent contexte, parties prenantes, problèmes, solutions, processus |
| Strategic | Session stratégique | évaluent les options stratégiques et décident ensemble |
| Planning | Session de planification | évaluent les choses à faire, fixent priorités et calendrier |
| Check-in | Session de synchronisation | s'informent de ce qu'ils ont accompli, font, et des besoins d'aide |
| Tactical | Session tactique | prennent des décisions à un niveau tactique |
| Review | Session de vérification | revoient la valeur créée ou les enseignements, avec les parties prenantes |
| Idea-Generation | Session d'idéation | génèrent des idées de problèmes, solutions, processus |
| Problem-Solving | Résolution de problème | essaient de trouver des solutions à un problème |
| Information-Sharing | Partage d'informations | partagent des informations importantes ou pertinentes |
| Decision-Making | Prise de décisions | prennent des décisions importantes |
| Coordination | Session de coordination | évaluent les dépendances et leurs impacts |
| Retrospective | Session de rétrospective | partagent leur façon de travailler et leur niveau de collaboration |
| Learning | Session d'apprentissage | explorent et apprennent collectivement sur un sujet |
| Training | Session de formation | se réunissent pour être formés sur un sujet |

> Correspondance EN↔FR **déduite** de l'ordre et du sens (le PDF ne donne que les titres FR). Le PDF ajoute que ces sessions peuvent être en présentiel ou à distance, synchrones ou asynchrones, et que l'IA change la nature des réunions (transcription, contributions flexibles).

**Options de vote (6)** :

| EN | FR (carte) | Ce que vous dites |
|---|---|---|
| Yes | **Oui / Ok** | « Je soutiens la notion soumise au vote » — réponse habituelle |
| Bravo | **Bravo / Bien sûr !!!** | « Je soutiens la notion et je vais consacrer mon temps à la réaliser » |
| Don't Know | **Je ne sais pas** | « Je n'ai pas d'avis (et j'ai peut-être besoin de plus d'informations) » ≈ abstention |
| Won't Fight | **Je ne m'oppose pas** | « Je ne soutiens ni ne rejette ; je ne suis pas opposé à ce que d'autres prennent la décision » ≈ vote blanc/protestation |
| No | **Non / Nope** | « Je suis contre », sans effort pour empêcher |
| Veto | **Veto / Pas moyen** | « Je suis contre et je vais consacrer mon temps à la combattre » — à réserver aux idées dangereuses, coûteuses ou trop longues |

Le PDF liste aussi les avantages du vote (représentation, légitimité, empowerment) et ses inconvénients (ignorance, apathie, manipulation, simplification excessive, fatigue décisionnelle).

**Méthodes de décision (15)** — classées sur un spectre de **distribution du pouvoir** (égalitaire ↔ inégalitaire) :

| Catégorie | Méthodes (EN → FR carte) |
|---|---|
| **Égalitaires** (tout le monde a la même influence) | Unanimity → Unanimité · Fist to Five → De un à cinq · Scoring → Note pondérée · Dot-Voting → Vote par points · Multi-Voting → Classement |
| **Moins égalitaires** | Consensus · Supermajority → Nette majorité · Majority → Majorité · Plurality → Pluralité · Consent → Consentement · Brainstorming |
| **Inégalitaires** (influence inégale) | Authority → Autorité · Commission → Comité restreint · Randomizing → Au hasard · Deferral → Report |

Considérations du PDF : une répartition du pouvoir n'est pas toujours négative (elle peut simplifier) ; la **fatigue décisionnelle** dégrade la qualité ; les méthodes informelles **ne passent pas à l'échelle**.

### 3.4 Setup d'objectifs

**Dimensions stratégiques (14)** — titres FR et définition :

| EN | FR | Idée |
|---|---|---|
| Differentiation | Différenciation | Se démarquer par des produits/services uniques |
| Market Segmentation | Segmentation du marché | Segmenter pour mieux cibler et servir |
| Value Chain | Chaîne de valeur | Optimiser et ajouter de la valeur à chaque étape de production |
| Marketing Channel | Canal de commercialisation | Choisir intermédiaires et canaux pour la visibilité et la distribution |
| Customer Relationships | Relations clients | Connexions significatives par interactions personnalisées |
| Revenue Model | Modèle de revenus | Méthodes de génération de revenus, santé financière à long terme |
| Pricing | Tarification | Prix optimal selon valeur perçue et paysage concurrentiel |
| People | Force de travail | Recrutement et développement alignés sur les objectifs |
| Technology | Technologie | Sélectionner et investir dans les technologies essentielles |
| Partnership | Partenariats | Alliances pour étendre la portée et créer des synergies |
| Organizational Structure | Structure organisationnelle | Structure qui favorise collaboration et exécution rapide |
| Business Process | Processus d'entreprise | Rationaliser pour efficacité, moins d'erreurs |
| Finance | Finances | Gérer avec prudence pour stabilité et développement durable |
| Political Advocacy | Lobbying | Influencer la politique publique pour protéger les intérêts |

**Sens et raison d'être (Ikigai).** Quatre cartes, quatre régions du diagramme de Venn : *ce que vous aimez* (passion), *ce dont le monde a besoin* (mission), *ce pour quoi vous êtes payé* (profession), *ce pour quoi vous êtes doué* (vocation). Chacune est valide seule, mais se limiter à une seule n'est pas durable ; l'intersection des quatre est l'*Ikigai*. Le but doit aussi s'aligner sur des objectifs collectifs, pas seulement individuels.

**Paris et Objectifs** — les objectifs sont des « paris » classés du sûr au fou, avec une **probabilité de réussite** :

| Carte | Probabilité | Sens |
|---|---|---|
| Pari sûr | **100 %** | « Nous nous engageons à réaliser pleinement l'objectif » — domaine bien connu, exploitation de méthodes éprouvées |
| Pari à faible risque | **75 %** | Réalisation visée mais part d'incertitude, exploration limitée |
| Pari à risque moyen | **50 %** | « Même si nous voulons tout faire, un succès partiel serait un gain » |
| Pari à haut risque | **25 %** | Territoire inconnu ; presque tout est nouveau |
| Pari fou | **10 %** | Comme lancer une idée de startup ; il est probable que ça ne marche pas, mais ça vaut la peine |

Mise en garde du PDF : attention aux approches traditionnelles type MBO ; l'organisation doit rester adaptable.

**Granularité des travaux** — grille 3 × 3 :

| | **Epic** (grande taille : semaines ou plus) | **Story** (taille moyenne : jours) | **Pièce / Tâche** (petite taille : heures ou moins) |
|---|---|---|---|
| **Découverte** — réduire les risques | Discovery Epic | Discovery Story | Discovery Piece |
| **Fabrication / Livraison** — capturer la valeur | Delivery Epic | Delivery Story | Delivery Piece |
| **Amélioration** — amélioration continue | Improvement Epic | Improvement Story | Improvement Piece |

Distinction clé : une **initiative** est un travail qui continue de demander de l'attention (la valeur se dégrade sans maintenance) ; un **objectif** est une cible qui, une fois atteinte, est « complétée ».

**Valeurs comportementales** — grille 2 × 2 (inspirée des travaux de Patrick Lencioni) :

| | **Actuel** (mis en œuvre) | **Aspirationnel** (souhaité) |
|---|---|---|
| **Individuel** (innée, vient de soi) | **Core** — valeur fondamentale | **Wish** — valeur espérée / ambitieuse |
| **Culturel** (acquise, copiée des autres) | **Emergent** — valeur émergente / acquise | **Expected** — valeur attendue / aspirée |

Une valeur essentielle pour une personne peut être émergente pour une autre ; le défi est de **les identifier**.

**Vision de l'Expérience (6)** : *Persona* (comportements réels plutôt que démographie) · *Contexte* (définir les clients par leurs besoins) · *Peine* / *Pain* (situations inconfortables à soulager) · *Gain* (combler l'écart entre état actuel et désiré) · *Proposition de valeur* · *Feeling* (l'expérience est avant tout une question de ressenti). Le PDF insiste sur le *Job-to-Be-Done* et le « fossé du bonheur » entre attentes et situation actuelle.

**Déclencheurs de routines (7)** :

| EN | FR | Exemple de la carte |
|---|---|---|
| Time-Based | Temporel | Réunion toujours à 10 h |
| Location-Based | Localisé | S'asseoir au bureau → ouvrir l'application |
| Sensory | Sensoriel | Post-it de rappel |
| Social | Social | Un binôme de programmation qui attend |
| Sequence | Séquentiel (habitude-stacking) | Mise à jour du backlog après la réunion de planification |
| Event | Événementiel | Café et gâteau quand la cloche sonne |
| Emotional | Émotionnel | Envoyer un kudos à un ami quand on est excité |

**Mesures et métriques (5)** :

| EN | FR | Observation sur… | Exemple |
|---|---|---|---|
| Input | Entrant | ce qui entre dans l'équipe | capacité de l'équipe, heures de travail |
| Process | Processus | ce qui se passe dans l'équipe | taille de la file d'attente, délai d'exécution |
| Output | Sortant | ce qui sort de l'équipe | vitesse, sorties par jour |
| Outcome | Bénéfices | ce qui arrive aux parties prenantes | NPS, taux de conversion |
| Impact | Impact | ce qui arrive au contexte | MRR, rentabilité |

Le PDF ajoute la distinction **indicateurs avancés** (qui prévoient) et **retardés** (qui constatent).

**Dimension des objectifs (6)** — six aspects « fleur » : **Se diriger** (Self-Direct) · **S'aligner** (Self-Align) · **S'engager** (Peer-Commit) · **Mesurer** (Self-Monitor) · **Examiner** (Self-Review) · **Récompenser** (Peer-Reward). Inspirés de Direction / Alignement / Engagement et des quatre étapes de la gestion de la performance. Principe : *« nous préférons que les gens se fixent des objectifs pour eux-mêmes et non pour les autres »*.

### 3.5 Process & croissance

**Innovation Vortex (7)** — mélange de Design Thinking et de Lean Startup ; itératif :

| EN | FR (carte) | Libellé sur le tourbillon | Contenu |
|---|---|---|---|
| Contextualize | Contextualiser | Cadrer | Réduire l'innovation à un domaine ; décider qui sont les utilisateurs |
| Empathize | Comprendre | Découvrir | Frustrations, aspirations, expériences des utilisateurs potentiels |
| Synthesize | Synthétiser | Définir | Analyser les observations, formuler les problèmes |
| Hypothesize | Faire des hypothèses | Imaginer | Idées de solutions, proposition de valeur |
| Externalize | Matérialiser | Fabriquer | Créer le plus petit prototype (MVP) et le mettre à disposition |
| Sensitize | Monitorer | Tester | Collecter des données sur l'efficacité des prototypes |
| Systematize | Généraliser | Apprendre | Décider quoi faire de ce qu'on a appris ; possible retour au début |

**Contraintes de planification (8)** : le triangle de gestion de projet, chaque axe étant **fixe** ou **flexible** — Périmètre (scope), Durée (time), Coûts (resources), Qualité.

**Motivation (24 « Human Drives »)** — titres FR : la curiosité, la spiritualité, la créativité, la beauté, l'excellence (Competence), la nourriture, la sexualité, la propriété (Ownership), la loyauté, la reconnaissance, l'exercice physique, l'intimité, l'appartenance, l'influence, le repos, l'amitié, le sens, la sécurité, la justice, la liberté, la famille, la stabilité (Certainty), la sûreté (Safety), la santé. Usage : comprendre et prédire les comportements pour concevoir des produits alignés sur de vrais désirs.

**Horizons d'investissement (« MAEP »).** Maintenance, Amélioration, Extension, Perturbation. Le modèle est dit **inspiré de McKinsey** et adapté pour inclure la **Maintenance comme horizon préliminaire (H0)**. À gérer **en parallèle**, en diversifiant les rôles dans les équipes pour couvrir tous les horizons sans surcharger un groupe. Les cartes (étoiles) sont celles de la fiche 07 — mais voir la note sur les lettres en §4.

**Flux de valeur (4)** : *Produit matériel* (objet numérique ou physique remis), *Service immatériel* (avantage fonctionnel temporaire), *Événement* (la valeur est l'expérience), *Projet* (combinaison de flux de valeur permettant la transition de l'un à l'autre).

**Listes et backlogs (6)** : FIFO · LIFO · To-do list (non ordonnée : tout doit être traité, dans n'importe quel ordre) · To-do list ordonnée (tout doit être traité, par priorité — ex. backlog de sprint) · Liste de souhaits (non ordonnée : seuls certains éléments traités, ordre indifférent) · Liste de souhaits ordonnée (seuls certains éléments, choisis par priorité — ex. backlog produit).

**Options de financement (11)** : Budget basé sur la valeur · Budget basé sur les coûts · Budgétisation par étapes (*stage-gate*) · Budgétisation continue · Autofinancement · Bootstrapping · Capitaux d'investissement · Financement participatif · Subventions · Prêts · Mécénat.

**Étapes du cycle de vie (10)** — titres FR des cartes (n° = repère sur le schéma, voir [07](07-annotations-du-schema.md)) : 1 *Initiation* · 2 *Exploration* (Expedition) · 3 *Constitution* (Formation) · 4 *Validation* · 5 *Stabilisation* · 6 *Accélération* · 7 *Cristallisation* · 8 *Expansion* · 9 *Conservation* · 10 *Fin de vie* (Termination). Idée centrale : au début on **expérimente**, ensuite on **exécute** ; savoir où l'on se situe aide à ajuster le management. Le cycle est **fractal** : il s'applique à une entreprise comme à un produit ou service. Détails du PDF : à l'étape 9 le déclin est marqué par une trésorerie parfois négative → réduction des coûts et recherche de modèles alternatifs ; à l'étape 10, décision entre arrêt définitif ou bascule vers une autre activité.

## 4. Écarts, coquilles et points de vigilance

Ces points sont **dans le PDF** (vérifiés sur les cartes et les textes, pas des erreurs de lecture) :

| # | Page | Constat |
|---|---|---|
| 1 | Flux de valeur (p. 21) | Le bloc « Utilité » est une **copie du texte Investment Horizons** (MAEP) |
| 2 | Flux de valeur | Les descriptions des cartes **Événement** et **Projet** sont **inversées** par rapport à la définition de chaque carte |
| 3 | Liste et backlog (p. 22) | La description de **LIFO recopie celle de FIFO** (« FIFO = Premier entré, premier sorti ») |
| 4 | Liste et backlog | Les descriptions des deux **listes de souhaits** sont **inversées** par rapport aux cartes (la liste « ordonnée » est décrite « non ordonnée ») ; j'ai suivi les **cartes** en §3.5 |
| 5 | Horizons d'investissement (p. 20) | Sur ces cartes FR, l'étoile or de l'**Amélioration porte la lettre « A »**, alors que sur le schéma EN officiel elle porte « **I** » (Improvement) et une étoile verte porte « **A** » (cf. fiche 07/10). Ne vous fiez pas à la **lettre** entre langues ; couleur et rang (H0 → H3) sont les repères stables |
| 6 | Horizons d'investissement | Le texte nomme H3 « **Perturbation** » alors que la carte dit « Disruption » |
| 7 | Niveaux de délégation (p. 13) | Le texte liste « Dire, Vendre, Consulter, Convenir, Conseiller, Demander, Déléguer » ; les cartes disent *Annoncer, Vendre, Consulter, S'entendre, Conseiller, S'informer, Déléguer* |
| 8 | Niveaux de participation (p. 11) | Le texte d'intro dit « Régulier, Participant » ; les cartes disent **Adhérent, Participant**, et **Meneur** pour *Leader* |
| 9 | Types de zones (p. 6) | La fourchette **10–50** personnes est présentée comme taille idéale de tout Turf, alors que le site ne la donne que pour la Team of Teams |
| 10 | Assignation des rôles (p. 9) | « Choisie automatiquement de manière automatique » (tautologie dans la définition d'Auto-sélection) |

**Conséquence :** le PDF est un **bon outil de vocabulaire FR et d'illustration**, mais en cas de doute sur une définition, **la carte ou la page unfix.com fait foi**.

## 5. Nouveauté : « Types de feedback » (add-on)

Jeu **absent** du catalogue unfix.com consulté (page `/feedback-types` introuvable ; aucune mention dans « All Pattern Sets »). Présenté dans le PDF comme **Add-on**, donc probablement une extension de BeTomorrow plutôt qu'un jeu officiel — **non vérifié**.

| Carte | Idée |
|---|---|
| **Le Sandwich** | Critique constructive encadrée par deux commentaires positifs |
| **Le CIA** | Comportement, Impact, Avenir — retour non violent et constructif |
| **Le Perfection Game** | Évaluation positive et suggestions ; note sur 10, aspects positifs, suggestions pour atteindre la perfection |
| **Le DESC** | Décrire, Exprimer, Spécifier, Clarifier — pour les situations délicates sans réaction défensive |
| **La tactique** | Ajuster tactiques/stratégies dans des situations déterminées ; utile pour des modifications à court terme |
| **Le constructif** | Reconnaître les forces, puis proposer des améliorations concrètes |
| **Le Feedback 360** | Avis de collègues, supérieurs, parfois clients — perspective complète |
| **Le Feedforward** | Actions futures et solutions plutôt qu'erreurs passées |
| **Le SBI** | Situation, Comportement, Impact — retour factuel et précis |
| **Le AAA** | Appréciation, Amplification, Ajustement — valoriser les réussites, étendre, ajuster |
| **Le Destructif** | **Anti-pattern** : critique sans solution ; démoralise et érode la confiance |

Principes du PDF : adapter le feedback au contexte et à la dynamique, éviter le générique non spécifique, équilibrer positif et négatif pour maintenir motivation et engagement.

> **Mise à jour :** la collection de cartes de la formation ([cartes/README.md](cartes/README.md), [fiche 12](12-ce-que-les-cartes-precisent.md)) a permis de **vérifier sur les cartes** les titres et définitions de ce §3 pour Crew, Forum, Base, Dependency Breakers, Role Attributes, Participation Levels, Teaming Options et Time Commitments : ils sont conformes. Seul §3.1 *Types de zones* (taille d'un Turf) reste une affirmation propre au PDF.

> **Précision issue du kit (fiche 15) :** le quatrième exemple du kit (incubateur, Base *Fully Segregated*) contient pourtant une **Customer Experience Team**. La phrase du PDF « sans nécessité d'un Experience Crew » doit se lire comme une absence de *besoin*, pas comme une interdiction.

## 6. Droits d'usage

Le PDF porte le badge **CC BY-NC-SA** (version non précisée) : attribuer à **unFIX × BeTomorrow**, ne pas l'utiliser commercialement, partager toute œuvre dérivée **dans les mêmes conditions**. Cette fiche en est une dérivée : elle doit rester **non commerciale** et être partagée sous les mêmes conditions. Les contenus de unfix.com ont leurs propres conditions (voir fiche 10).
