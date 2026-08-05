export type QuestionnaireQuestionType = 'rating' | 'text' | 'yesno'

export interface QuestionnaireQuestionShowWhen {
  questionId: string
  equals: boolean | string | number
}

export interface QuestionnaireQuestion {
  id: string
  label: string
  type: QuestionnaireQuestionType
  section?: string
  required?: boolean
  min?: number
  max?: number
  placeholder?: string
  rows?: number
  showWhen?: QuestionnaireQuestionShowWhen
}

/** Questionnaire de satisfaction stagiaire — modifier ici pour ajuster les questions. */
export const FORMATION_QUESTIONNAIRE: QuestionnaireQuestion[] = [
  {
    id: 'note_globale',
    label: 'Intêret de la formation',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'contenu',
    label: 'Le contenu / programme répondait-il à vos attentes ?',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'Equilibre',
    label: 'L\'équilibre théorie / pratique vous a convenu ?',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'documentation',
    label: 'Qualité de la documentation',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'conditions',
    label: 'Conditions matérielles ?',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'méthodes',
    label: 'Méthodes pédagogiques ?',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'animation',
    label: 'Animation',
    type: 'rating',
    required: true,
    min: 1,
    max: 5,
  },
  {
    id: 'vos attentes',
    label: 'La formation a-t-elle répondu à vos attentes ?',
    type: 'yesno',
    required: true,
  },
  {
    id: 'recommandation',
    label: 'Recommanderiez-vous cette formation à une connaissance ?',
    type: 'yesno',
    required: true,
  },
  {
    id: 'recommandation_pourquoi_non',
    label: 'Si non, pourquoi ?',
    type: 'text',
    showWhen: { questionId: 'recommandation', equals: false },
    required: true,
    placeholder: 'Indiquez ce qui vous a freiné…',
    rows: 3,
  },
  {
    id: 'points_forts',
    label: 'Points forts',
    type: 'text',
    placeholder: 'Ce qui vous a particulièrement plu ou servi…',
    rows: 4,
  },
  {
    id: 'points_ameliorer',
    label: 'Points à améliorer',
    type: 'text',
    placeholder: 'Ce que nous pourrions faire mieux…',
    rows: 4,
  },
  {
    id: 'commentaires_libres',
    section: 'Commentaires libres',
    label: 'Vos commentaires',
    type: 'text',
    placeholder: 'Tout commentaire que vous souhaitez nous transmettre…',
    rows: 5,
  },
]

export type QuestionnaireReponses = Record<string, string | number | boolean | null>

export function isQuestionVisible(
  question: QuestionnaireQuestion,
  reponses: QuestionnaireReponses
): boolean {
  if (!question.showWhen) return true
  return reponses[question.showWhen.questionId] === question.showWhen.equals
}

export function emptyQuestionnaireReponses(): QuestionnaireReponses {
  const reponses: QuestionnaireReponses = {}
  for (const q of FORMATION_QUESTIONNAIRE) {
    if (q.type === 'rating') reponses[q.id] = q.min ?? 1
    else if (q.type === 'yesno') reponses[q.id] = null
    else reponses[q.id] = ''
  }
  return reponses
}

export function validateQuestionnaireReponses(
  raw: unknown
): { ok: true; reponses: QuestionnaireReponses; noteGlobale: number } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Réponses invalides' }
  }

  const input = raw as Record<string, unknown>
  const reponses: QuestionnaireReponses = {}

  for (const question of FORMATION_QUESTIONNAIRE) {
    const visible = isQuestionVisible(question, input as QuestionnaireReponses)
    if (!visible) {
      reponses[question.id] = null
      continue
    }

    const value = input[question.id]

    if (question.type === 'rating') {
      const min = question.min ?? 1
      const max = question.max ?? 10
      const num = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10)
      if (!Number.isFinite(num) || num < min || num > max) {
        if (question.required) {
          return { ok: false, error: `Réponse requise : ${question.label}` }
        }
        reponses[question.id] = null
      } else {
        reponses[question.id] = num
      }
      continue
    }

    if (question.type === 'yesno') {
      if (value === true || value === 'oui' || value === 'yes') {
        reponses[question.id] = true
      } else if (value === false || value === 'non' || value === 'no') {
        reponses[question.id] = false
      } else if (question.required) {
        return { ok: false, error: `Réponse requise : ${question.label}` }
      } else {
        reponses[question.id] = null
      }
      continue
    }

    const text = value == null ? '' : String(value).trim()
    if (question.required && !text) {
      return { ok: false, error: `Réponse requise : ${question.label}` }
    }
    reponses[question.id] = text || null
  }

  const noteGlobale = reponses.note_globale
  if (typeof noteGlobale !== 'number') {
    const q = FORMATION_QUESTIONNAIRE.find((item) => item.id === 'note_globale')
    const max = q?.max ?? 10
    return { ok: false, error: `La note globale est requise (1 à ${max})` }
  }

  return { ok: true, reponses, noteGlobale }
}

export function formatQuestionnaireAnswerForDisplay(
  question: QuestionnaireQuestion,
  value: string | number | boolean | null | undefined
): string {
  if (value == null || value === '') return '—'
  if (question.type === 'yesno') return value === true ? 'Oui' : value === false ? 'Non' : '—'
  if (question.type === 'rating') {
    const max = question.max ?? 5
    return `${value}/${max}`
  }
  return String(value)
}

/** Valeur brute pour export Excel (nombre pour les notes, Oui/Non pour le booléen). */
export function formatQuestionnaireAnswerForExport(
  question: QuestionnaireQuestion,
  value: string | number | boolean | null | undefined
): string | number {
  if (value == null || value === '') return ''
  if (question.type === 'yesno') {
    if (value === true) return 'Oui'
    if (value === false) return 'Non'
    return ''
  }
  if (question.type === 'rating') {
    const num = typeof value === 'number' ? value : parseInt(String(value), 10)
    return Number.isFinite(num) ? num : ''
  }
  return String(value).trim()
}

export function getQuestionExportHeader(question: QuestionnaireQuestion): string {
  if (question.type === 'rating') {
    const max = question.max ?? 5
    return `${question.label} (/${max})`
  }
  return question.label
}

export function getQuestionLabel(questionId: string): string {
  return FORMATION_QUESTIONNAIRE.find((q) => q.id === questionId)?.label ?? questionId
}
