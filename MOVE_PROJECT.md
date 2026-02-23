# Instructions pour déplacer le projet hors de OneDrive

## Option 1 : Déplacer manuellement (Recommandé)

1. **Arrêter le serveur de développement** si il est en cours d'exécution
2. **Fermer tous les éditeurs** qui ont le projet ouvert
3. **Copier le dossier** `CRM Formation` depuis :
   ```
   C:\Users\lucas.senechal\OneDrive - RINGENWALD\Bureau\CRM Formation
   ```
   Vers un nouvel emplacement, par exemple :
   ```
   C:\Projets\CRM Formation
   ```
4. **Ouvrir le nouveau dossier** dans votre éditeur
5. **Relancer** `npm run dev` depuis le nouveau dossier

## Option 2 : Exclure le dossier de OneDrive

1. Ouvrir **Paramètres Windows**
2. Aller dans **Comptes** > **Synchroniser mes paramètres**
3. Cliquer sur **Gérer la synchronisation OneDrive**
4. Décocher le dossier **Bureau** ou créer une exclusion spécifique pour le dossier du projet

## Note importante

⚠️ **Attention** : Si vous déplacez le projet, assurez-vous de :
- Sauvegarder tous vos changements
- Mettre à jour les chemins dans votre éditeur si nécessaire
- Vérifier que `.env.local` est toujours présent dans le nouveau dossier
