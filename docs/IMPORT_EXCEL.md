# Documentation Import Excel/CSV

## Format de fichier attendu

L'import de stagiaires accepte les formats suivants :
- CSV (`.csv`)
- Excel (`.xlsx`, `.xls`)

## Colonnes attendues

Le fichier doit contenir les colonnes suivantes (certaines sont optionnelles) :

| Colonne | Requis | Description |
|---------|--------|-------------|
| `nom` | ✅ | Nom du stagiaire |
| `prenom` | ✅ | Prénom du stagiaire |
| `email` | ✅ | Email (doit être unique) |
| `fonction` | ✅ | Fonction du stagiaire |
| `telephone` | ❌ | Numéro de téléphone |
| `entreprise` | ❌ | Nom de l'entreprise |
| `date_naissance` | ❌ | Date de naissance (format: YYYY-MM-DD) |
| `sexe` | ❌ | M, F ou Autre |
| `niveau_etude` | ❌ | Niveau d'étude |
| `notes` | ❌ | Notes additionnelles |

## Exemple de fichier CSV

```csv
nom,prenom,email,fonction,telephone,entreprise
Dupont,Jean,jean.dupont@example.com,Chef d'équipe,0123456789,Entreprise A
Martin,Marie,marie.martin@example.com,Technicienne,0987654321,Entreprise B
```

## Utilisation

1. Allez sur la page **Stagiaires**
2. Cliquez sur **Importer CSV**
3. Sélectionnez votre fichier
4. Cliquez sur **Importer**

## Gestion des erreurs

- Si un email existe déjà, l'import sera partiellement réussi (les autres stagiaires seront importés)
- Les lignes avec des champs requis manquants seront ignorées
- Un message d'erreur s'affichera en cas de problème
