# Ajout du champ duree_unite à la table modules

## Instructions pour Supabase

1. Connectez-vous à votre projet Supabase
2. Allez dans l'éditeur SQL (SQL Editor)
3. Exécutez le script `add_duree_unite.sql`

## Ce que fait le script

- Ajoute la colonne `duree_unite` à la table `modules`
- Définit la valeur par défaut à `'minutes'`
- Ajoute une contrainte pour n'accepter que `'heures'` ou `'minutes'`
- Met à jour les valeurs existantes à `'minutes'` par défaut

## Important

- La durée est **toujours stockée en minutes** dans la base de données
- Le champ `duree_unite` indique l'unité d'origine choisie par l'utilisateur
- Lors de la création/modification, si l'utilisateur choisit "heures", la valeur est convertie en minutes avant stockage
- Lors de l'affichage, la valeur est reconvertie selon l'unité choisie

## Exemple

- Si l'utilisateur saisit "2 heures" → stocké comme `duree = 120` (minutes) et `duree_unite = 'heures'`
- Si l'utilisateur saisit "90 minutes" → stocké comme `duree = 90` (minutes) et `duree_unite = 'minutes'`
