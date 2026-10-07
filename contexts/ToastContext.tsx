'use client'

import { createContext, useCallback, useContext, useState } from 'react'

export type ToastType = 'success' | 'error' | 'info'

interface Toast {
  id: number
  message: string
  type: ToastType
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let id = 0
const TOAST_DURATION = 4500

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const currentId = ++id
    setToasts((prev) => [...prev, { id: currentId, message, type }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== currentId))
    }, TOAST_DURATION)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 max-w-sm"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`
              px-4 py-3 rounded-lg shadow-lg border
              ${t.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : ''}
              ${t.type === 'error' ? 'bg-red-50 border-red-300 text-red-900' : ''}
              ${t.type === 'info' ? 'bg-card border-border text-text-primary shadow-card' : ''}
            `}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
