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
              ${t.type === 'success' ? 'bg-green-900/90 border-green-600 text-white' : ''}
              ${t.type === 'error' ? 'bg-red-900/90 border-red-600 text-white' : ''}
              ${t.type === 'info' ? 'bg-card border-accent text-text-primary' : ''}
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
