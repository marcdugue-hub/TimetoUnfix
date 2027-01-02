# 17 — Règles implicites de la pratique

Cette fiche rassemble des règles que les praticiens unFIX appliquent **sans les écrire**, parce qu'elles leur paraissent évidentes. unFIX ne les publie pas : elles ne figurent ni dans les cartes, ni dans le kit, ni dans le site.

## 0. Statut et niveau de preuve

| Code | Source | Valeur |
|---|---|---|
| **P** | **Convention de pratique** : règle implicite des praticiens, énoncée par le propriétaire du projet | moyenne : un seul témoin, non recoupée avec une source écrite |

- **P n'est pas I** (interprétation tirée d'une observation, voir [02](02-lire-le-schema.md) §0) : une règle P est une convention **affirmée**, pas déduite d'un schéma.
- **P n'est pas T** : unFIX ne l'a pas écrite. Ne jamais la présenter comme un fait unFIX.
- Le code **P** ne doit pas être confondu avec les identifiants **P1–P6** des règles sur les personnes (fiche 02) : le premier qualifie une preuve, les seconds nomment des règles.
- Les règles ci-dessous sont des **valeurs par défaut de pratique**. Un praticien peut les enfreindre à dessein (voir B3).

## 1. Les Bases

| ID | Règle | Preuve |
|---|---|---|
| **B1** | **Deux Bases ne se chevauchent pas.** Une Base est la « maison » d'un ensemble de personnes ([05](05-base-turf-gouvernance.md)) ; qu'elle en recouvre une autre n'a pas de sens | P |
| **B2** | **L'empreinte d'une Base** est le grand cercle **plus tous les éléments qui en débordent** (par exemple les flux de valeur, règle L3 de [02](02-lire-le-schema.md)). C'est l'empreinte, non le cercle seul, qui ne doit pas toucher celle d'une autre Base | P |
| **B3** | Un chevauchement peut être **dessiné volontairement** pour **montrer un problème d'organisation** (par exemple deux Bases qui se disputent des mêmes personnes). B1 est donc une pratique par défaut, pas une loi du modèle | P |
| **B4** | Une Base qui **appartient à une autre Base** se dessine comme un **petit rond contenant une maison**, avec **son nom en dessous**. Son **détail** est dans une **Base séparée** (grand cercle). Variante de F1 et F2 ([02](02-lire-le-schema.md) §7), qui placent une maison dans une barre de flux puis sortent la Base du cercle | P |

```
  Dans la Base A                  Ailleurs, séparée
  =====( H )=====                 Base B, grand cercle,
        Nom B                     avec tous ses détails
```

## 2. Les personnes (avatars)

Complète P1 à P6 ([02](02-lire-le-schema.md) §5). Le préfixe **H** désigne les règles sur les humains représentés ; il évite la confusion entre le code de preuve **P** et les identifiants P1–P6.

| ID | Règle | Preuve |
|---|---|---|
| **H1** | **L'image d'un avatar est libre.** Le kit dessine un smiley (émoji), mais la pratique accepte toute sorte d'avatar : smiley, **photo**, illustration, etc. Un smiley est le choix par défaut, pas une obligation | P |
| **H2** | Le **sens** d'un avatar est porté par son **entourage** (disque blanc, disque gris à double contour pour la tête d'équipe, voir P2 et [15](15-kit-visuel-et-exemples.md) §2.6), **non par l'image**. Changer l'image ne change pas la lecture du schéma | P + I |

Source : le propriétaire du projet, d'après le PDF du kit (`export_miro/Organisation_Pr_voyance_Individuelle.pdf`, voir [15](15-kit-visuel-et-exemples.md)) où les smileys se distinguent par leur entourage. Le propriétaire précise que certains praticiens utilisent des photos.

Lecture (I, à confirmer) : H2 suppose que le marqueur de tête (P2) s'applique aussi autour d'une photo ou d'une illustration. Le kit ne le montre qu'avec des smileys.

## 3. Ce que ces règles ne disent pas

À ne pas inventer :

- **Aucune tolérance de contact** : le texte ne dit pas si deux empreintes qui se touchent sans se recouvrir sont acceptables.
- **Aucune taille** pour le petit rond de B4, et **aucune règle sur son contour** : on ne sait pas s'il porte le style de contour du type de la Base (plein, tirets, pointillé).
- **Aucun lien** formel entre le petit rond et la Base détaillée : le nom est la seule correspondance observée.
- **Aucune règle sur la Base d'appartenance d'une Crew** quand deux Bases se chevauchent. Ce choix est une décision du produit, pas une pratique unFIX.
- **Aucune règle sur les avatars non-émoji** : ni découpe (rond ou non), ni taille, ni manière de poser le marqueur de tête autour d'une photo, ni mélange de styles dans un même schéma.

## 4. Lien avec le produit

L'éditeur applique B1 par défaut et laisse l'utilisateur la **débrayer au niveau du document**. Les comportements associés (arrêt au contact, rattachement d'une Crew quand la règle est débrayée) sont des décisions de produit : voir `docs/prd.md` et `docs/decisions/0002-canvas-engine-tldraw.md`.

Pour H1 et H2, les collections d'avatars libres de droits et leurs licences sont dans `assets/README.md`. Le choix des avatars proposés par défaut, et l'import de photos, sont des décisions de produit ouvertes (`docs/open-questions.md`).
