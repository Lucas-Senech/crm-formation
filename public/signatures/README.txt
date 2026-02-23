Signatures des formateurs pour les attestations et feuilles d'émargement PDF.

Nommage des fichiers (PNG de préférence, fond transparent) :
- Par slug : prenom-nom.png (ex. cyrille-moneta.png pour Cyrille Moneta)
- Par ID formateur : {uuid}.png (ex. le même que l’id dans la table formateurs)

Une seule des deux variantes est utilisée : d’abord par ID, puis par slug.

Positions à ajuster : lib/fillAttestationTemplate.ts (attestations), lib/fillEmargementTemplate.ts (émargement).
