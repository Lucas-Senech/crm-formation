import jsPDF from 'jspdf'

export interface AttestationData {
  stagiaireNom: string
  stagiairePrenom: string
  moduleTitre: string
  moduleCode: string
  dateDebut: string
  dateFin: string
  lieu: string
  dateDelivrance: string
  dateFinValidite?: string
}

export function generateAttestationPDF(data: AttestationData): jsPDF {
  const doc = new jsPDF()
  
  // En-tête
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('RINGENWALD INCENDIE', 105, 30, { align: 'center' })
  
  doc.setFontSize(16)
  doc.setFont('helvetica', 'normal')
  doc.text('ATTESTATION DE FORMATION', 105, 45, { align: 'center' })
  
  // Ligne de séparation
  doc.setLineWidth(0.5)
  doc.line(20, 55, 190, 55)
  
  // Corps du document
  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  
  let y = 75
  
  doc.text('Je soussigné, représentant de Ringenwald Incendie,', 20, y)
  y += 10
  
  doc.text('atteste que :', 20, y)
  y += 15
  
  doc.setFont('helvetica', 'bold')
  doc.text(`${(data.stagiaireNom || '').toUpperCase()} ${data.stagiairePrenom || ''}`.trim(), 20, y)
  y += 10
  
  doc.setFont('helvetica', 'normal')
  doc.text('a suivi avec assiduité la formation :', 20, y)
  y += 10
  
  doc.setFont('helvetica', 'bold')
  doc.text(`${data.moduleTitre} (${data.moduleCode})`, 20, y)
  y += 15
  
  doc.setFont('helvetica', 'normal')
  doc.text('qui s\'est déroulée :', 20, y)
  y += 10
  
  doc.text(`Du ${data.dateDebut} au ${data.dateFin}`, 20, y)
  y += 7
  doc.text(`Lieu : ${data.lieu}`, 20, y)
  y += 15
  
  if (data.dateFinValidite) {
    doc.text(`Cette attestation est valable jusqu'au ${data.dateFinValidite}.`, 20, y)
    y += 10
  }
  
  doc.text(`Fait à ${data.lieu}, le ${data.dateDelivrance}`, 20, y + 20)
  
  // Signature
  y += 40
  doc.line(20, y, 100, y)
  doc.text('Signature et cachet', 20, y + 5)
  
  return doc
}

export function generateEmargementPDF(
  sessionData: {
    moduleTitre: string
    moduleCode: string
    dateDebut: string
    dateFin: string
    lieu: string
    /** Début – fin (ex. 09:00 – 13:00), calculé à partir de la durée du module */
    heurePlage?: string
  },
  stagiaires: Array<{
    nom: string
    prenom: string
    entreprise?: string
    present: boolean
  }>
): jsPDF {
  const doc = new jsPDF()
  
  // En-tête
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.text('RINGENWALD INCENDIE', 105, 20, { align: 'center' })
  
  doc.setFontSize(14)
  doc.setFont('helvetica', 'normal')
  doc.text('FEUILLE D\'ÉMARGEMENT', 105, 30, { align: 'center' })
  
  // Informations session
  doc.setFontSize(10)
  doc.text(`Formation : ${sessionData.moduleTitre} (${sessionData.moduleCode})`, 20, 45)
  doc.text(`Dates : ${sessionData.dateDebut} au ${sessionData.dateFin}`, 20, 52)
  doc.text(`Lieu : ${sessionData.lieu}`, 20, 59)
  let infoY = 59
  if (sessionData.heurePlage) {
    infoY += 7
    doc.text(`Heure : ${sessionData.heurePlage}`, 20, infoY)
  }
  
  // Tableau
  const startY = infoY + 11
  const colWidths = [80, 80, 30]
  const headers = ['Nom et Prénom', 'Entreprise', 'Signature']
  
  // En-têtes du tableau
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  let x = 20
  headers.forEach((header, i) => {
    doc.rect(x, startY, colWidths[i], 8)
    doc.text(header, x + 2, startY + 6)
    x += colWidths[i]
  })
  
  // Lignes stagiaires
  doc.setFont('helvetica', 'normal')
  stagiaires.forEach((stagiaire, index) => {
    const y = startY + 8 + (index * 10)
    if (y > 280) {
      doc.addPage()
      return
    }
    
    x = 20
    doc.rect(x, y, colWidths[0], 10)
    doc.text(`${stagiaire.nom} ${stagiaire.prenom}`, x + 2, y + 7)
    x += colWidths[0]
    
    doc.rect(x, y, colWidths[1], 10)
    doc.text(stagiaire.entreprise || '-', x + 2, y + 7)
    x += colWidths[1]
    
    doc.rect(x, y, colWidths[2], 10)
    if (stagiaire.present) {
      doc.text('✓', x + 15, y + 7)
    }
  })
  
  return doc
}
