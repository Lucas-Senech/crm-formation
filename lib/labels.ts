const SESSION_STATUT_LABELS: Record<string, string> = {
  planifiee: 'Planifiée',
  terminee: 'Terminée',
  annulee: 'Annulée',
  en_cours: 'En cours',
}

export function formatSessionStatut(statut: string): string {
  return SESSION_STATUT_LABELS[statut] || statut
}
