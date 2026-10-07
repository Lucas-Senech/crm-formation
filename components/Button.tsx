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
          'bg-accent text-white border border-accent hover:bg-accent-hover hover:border-accent-hover shadow-sm shadow-accent/25': variant === 'primary',
          'bg-card border border-border text-text-primary hover:border-ringenwald-red hover:bg-background shadow-sm': variant === 'secondary',
          'bg-ringenwald-red text-white border border-ringenwald-red hover:bg-ringenwald-red-hover shadow-sm shadow-ringenwald-red/25': variant === 'danger',
          'bg-card text-text-primary border border-border hover:border-accent/50 hover:bg-background shadow-sm': variant === 'outline',
        },
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
