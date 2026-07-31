import { randomUUID } from 'crypto'

export function createEvaluationToken(): string {
  return randomUUID()
}

export function buildEvaluationPublicUrl(token: string, origin?: string): string {
  const base = origin?.replace(/\/$/, '') ?? ''
  return `${base}/evaluation/${token}`
}

export function buildSessionQuestionnairePublicUrl(token: string, origin?: string): string {
  const base = origin?.replace(/\/$/, '') ?? ''
  return `${base}/evaluation/session/${token}`
}
