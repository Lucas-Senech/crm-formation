# Mise à jour automatique des places disponibles

## Fonctionnement

Le système met automatiquement à jour le nombre de places disponibles lors de :
- **Création d'une inscription** : décrémente `places_disponibles`
- **Modification du statut d'une inscription** : recalcule si le statut change vers/à partir de 'inscrit' ou 'confirme'
- **Suppression d'une inscription** : incrémente `places_disponibles`

## Script SQL à exécuter

Exécutez le script `fix_places_disponibles_trigger.sql` dans Supabase SQL Editor pour :
1. Corriger le trigger existant
2. Synchroniser toutes les sessions existantes avec le bon nombre de places disponibles

## Vérifications dans l'API

L'API vérifie automatiquement :
- Avant chaque inscription : s'il reste des places disponibles
- Retourne une erreur si aucune place n'est disponible
- Empêche l'inscription multiple si pas assez de places

## Exemple

- Session avec `places_max = 12`
- 3 inscriptions existantes → `places_disponibles = 9`
- Inscription de 3 nouveaux stagiaires → `places_disponibles = 6`
- Suppression d'une inscription → `places_disponibles = 7`
