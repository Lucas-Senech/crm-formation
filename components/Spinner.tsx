'use client'

import clsx from 'clsx'

interface SpinnerProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
}

const sizeClasses = {
  sm: 'w-5 h-5 border-2',
  md: 'w-8 h-8 border-2',
  lg: 'w-12 h-12 border-2',
}

export default function Spinner({ className, size = 'md' }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Chargement"
      className={clsx(
        'animate-spin rounded-full border-accent border-t-transparent',
        sizeClasses[size],
        className
      )}
    />
  )
}
