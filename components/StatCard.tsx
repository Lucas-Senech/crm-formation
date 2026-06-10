'use client'

import { ReactNode } from 'react'
import { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  subtitle?: string
  trend?: {
    value: number
    isPositive: boolean
  }
  variant?: 'blue' | 'red'
}

export default function StatCard({ title, value, icon: Icon, subtitle, trend, variant = 'blue' }: StatCardProps) {
  const isRed = variant === 'red'
  const iconBg = isRed ? 'bg-ringenwald-red/20' : 'bg-accent/20'
  const iconBorder = isRed ? 'border-ringenwald-red/30' : 'border-accent/30'
  const iconColor = isRed ? 'text-ringenwald-red' : 'text-accent'
  const borderColor = isRed ? 'border-ringenwald-red/20' : 'border-accent/20'
  
  return (
    <div className={`bg-card border ${borderColor} rounded-lg p-6 hover:shadow-lg transition-all ${isRed ? 'hover:shadow-ringenwald-red/10' : 'hover:shadow-accent/10'}`}>
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-text-secondary text-sm mb-1">{title}</p>
          <p className="text-3xl font-bold text-text-primary">{value}</p>
          {subtitle && (
            <p className="text-text-secondary text-sm mt-1">{subtitle}</p>
          )}
          {trend && (
            <p className={`text-sm mt-2 ${trend.isPositive ? 'text-accent' : 'text-ringenwald-red'}`}>
              {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </p>
          )}
        </div>
        <div className={`${iconBg} p-3 rounded-lg border ${iconBorder}`}>
          <Icon className={iconColor} size={24} />
        </div>
      </div>
    </div>
  )
}
