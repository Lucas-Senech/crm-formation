Attestation (template)
======================

Pour que la génération d'attestation depuis une session utilise ton modèle PDF :

1. Copie ton fichier "Attestation_template.pdf" (le modèle vierge) dans ce dossier.
2. Nomme-le exactement : attestation_template.pdf

Dès que attestation_template.pdf est présent, le CRM remplira automatiquement :
- Nom du stagiaire (prénom + nom)
- Formation (titre + code du module)
- Date de la session
- Lieu (client - adresse)
- Nom du formateur (formateur de la session)
- Fait à (client ou Strasbourg par défaut)
- Date de délivrance

Sans ce fichier, une attestation simple est générée par défaut (jsPDF).

Positions des champs : définies dans lib/fillAttestationTemplate.ts (POSITIONS).
Tu peux les ajuster si le rendu ne correspond pas à ton modèle.
