# Migration : Remplacement de "lieu" par "client" et "adresse"

## Instructions

1. **Exécuter le script SQL dans Supabase** :
   - Aller dans Supabase > SQL Editor
   - Exécuter le contenu de `supabase/migrate_lieu_to_client_adresse.sql`

2. **Ce que fait le script** :
   - Ajoute les colonnes `client` et `adresse` à la table `sessions`
   - Migre les données existantes de `lieu` vers `client` (et laisse `adresse` vide)
   - **Note** : La colonne `lieu` n'est pas supprimée automatiquement pour éviter la perte de données. Vous pouvez la supprimer manuellement après vérification.

3. **Après la migration** :
   - Les nouvelles sessions utiliseront `client` et `adresse`
   - Les anciennes sessions auront leur `lieu` dans `client`
   - Vous pouvez mettre à jour manuellement les `adresse` si nécessaire

## Suppression de l'ancienne colonne (optionnel)

Une fois que vous êtes sûr que tout fonctionne correctement, vous pouvez supprimer la colonne `lieu` :

```sql
ALTER TABLE sessions DROP COLUMN IF EXISTS lieu;
```
