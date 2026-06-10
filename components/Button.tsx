'use client'

import { ButtonHTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'outline'
  children: ReactNode
}

export default function Button({ 
  variant = 'primary', 
  className, 
  children, 
  ...props 
}: ButtonProps) {
  return (
    <button
      className={clsx(
        'px-4 py-2 rounded-lg font-medium transition-colors',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        'flex items-center justify-center',
        {
          // Bouton principal : fond transparent, texte rouge, contour rouge (CTA)
          'bg-transparent text-ringenwald-red border border-ringenwald-red hover:bg-ringenwald-red hover:text-white hover:border-ringenwald-red shadow-sm shadow-ringenwald-red/30': variant === 'primary',
          // Bouton secondaire : fond carte sobre
          'bg-card border border-border text-text-primary hover:border-ringenwald-red hover:bg-card/80': variant === 'secondary',
          // Bouton danger : même base que primary (utilisé pour actions destructrices)
          'bg-ringenwald-red text-white border border-ringenwald-red hover:bg-ringenwald-red-hover shadow-sm shadow-ringenwald-red/30': variant === 'danger',
          // Bouton outline : fond transparent, contour blanc, texte blanc
          'bg-transparent text-white border border-white hover:bg-white/10': variant === 'outline',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
