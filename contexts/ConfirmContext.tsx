'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'
import Modal from '@/components/Modal'
import Button from '@/components/Button'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null)

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions>({
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    cancelLabel: 'Annuler',
    danger: false,
  })
  const resolveRef = useRef<(value: boolean) => void>(() => {})

  const confirm = useCallback((opts: ConfirmOptions) => {
    setOptions({
      confirmLabel: 'Confirmer',
      cancelLabel: 'Annuler',
      danger: false,
      ...opts,
    })
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve
    })
  }, [])

  const handleConfirm = useCallback(() => {
    resolveRef.current(true)
    setOpen(false)
  }, [])

  const handleCancel = useCallback(() => {
    resolveRef.current(false)
    setOpen(false)
  }, [])

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <Modal
        isOpen={open}
        onClose={handleCancel}
        title={options.title}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={handleCancel}>
              {options.cancelLabel}
            </Button>
            <Button
              variant={options.danger ? 'danger' : 'primary'}
              onClick={handleConfirm}
            >
              {options.confirmLabel}
            </Button>
          </div>
        }
      >
        <p className="text-text-primary">{options.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider')
  return ctx
}
