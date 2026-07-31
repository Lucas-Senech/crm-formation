# Configuration des Attestations

## Stockage dans Supabase Storage

Les attestations sont maintenant stockées dans Supabase Storage au lieu du système de fichiers local. Cela permet :
- Un stockage centralisé et sécurisé
- Un accès direct via des URLs publiques
- Une meilleure scalabilité

## Configuration requise

### 1. Créer le bucket Supabase Storage

Exécutez le script `supabase/create_attestations_bucket.sql` dans Supabase SQL Editor :

```sql
-- Le script crée :
-- - Un bucket 'attestations' public
-- - Les politiques d'accès nécessaires
```

### 2. Vérifier les variables d'environnement

Assurez-vous que votre `.env.local` contient :
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

## Utilisation

### Génération automatique d'attestation

Pour générer automatiquement une attestation pour une inscription :

```typescript
POST /api/inscriptions/[id]/attestation
```

Cette API :
1. Vérifie que le stagiaire était présent
2. Génère le PDF de l'attestation
3. Upload le PDF dans Supabase Storage
4. Met à jour l'inscription avec l'URL de l'attestation

### Upload manuel d'attestation

Pour uploader manuellement un fichier PDF :

```typescript
POST /api/inscriptions/[id]/upload
Content-Type: multipart/form-data
Body: { file: File }
```

## Affichage dans la fiche stagiaire

La page de détail du stagiaire (`/stagiaires/[id]`) affiche maintenant :
- Une section dédiée aux attestations reçues
- Les détails de chaque formation pour laquelle une attestation a été délivrée
- Un bouton de téléchargement pour chaque attestation

## Arborescence dans Supabase Storage

Chaque attestation est classée automatiquement dans le bucket `attestations` :

```
{année}/
  {date}_{module}_{client}/
    {entreprise}/
      {Prénom}-{NOM}_{id}.pdf
```

**Exemple :**

```
2026/
  2026-07-24_EPI-100_LABORATOIRES-DIEPHEZ/
    LABORATOIRES-DIEPHEZ/
      Martin-Jean_a1b2c3d4.pdf
      Dupont-Pierre_e5f6g7h8.pdf
```

| Niveau | Contenu |
|--------|---------|
| **Année** | Regroupement par année calendaire (fuseau Paris) |
| **Session** | Date + code module + client de la formation |
| **Groupe** | Entreprise du stagiaire (ou client si non renseigné) |
| **Fichier** | Prénom, nom et identifiant court de l'inscription |

Les dossiers sont créés automatiquement à l'upload — aucune action manuelle dans le dashboard Supabase.

> **Anciennes attestations** (fichiers à la racine du bucket) restent accessibles via leur URL en base. Régénérez-les depuis la session pour les classer dans la nouvelle arborescence.

## Format des fichiers

- **Format** : PDF uniquement
- **Taille max** : 10MB
- **Chemin Storage** : voir arborescence ci-dessus (`lib/attestationStoragePath.ts`)

## Migration depuis l'ancien système

Si vous aviez des attestations stockées localement dans `/public/attestations/`, vous devrez :
1. Les uploader manuellement dans Supabase Storage
2. Mettre à jour les URLs dans la table `inscriptions`
