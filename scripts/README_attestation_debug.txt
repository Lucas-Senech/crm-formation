Grille et rempli attestation
============================

Pour régler les positions d’écriture sur le template attestation :

1. À la racine du projet, lance :
   npx ts-node scripts/debug_attestation_grille.ts

2. Ouvre les deux fichiers générés dans scripts/ :
   - attestation_grille.pdf  : grille + coordonnées + labels des champs
   - attestation_rempli.pdf  : template rempli avec des données d’exemple

3. Compare avec ton Attestation_template.pdf et modifie les positions
   dans lib/fillAttestationTemplate.ts (objet POSITIONS_ATTESTATION).

4. Relance le script pour vérifier jusqu’à ce que le rempli soit bien aligné.
