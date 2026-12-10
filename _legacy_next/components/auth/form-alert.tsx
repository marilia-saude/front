import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

type FormAlertProps = {
  tone: 'error' | 'success' | 'info'
  children: ReactNode
}

const toneStyles = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  success: 'border-success/30 bg-success/10 text-foreground',
  info: 'border-dashed bg-muted/60 text-muted-foreground',
}

const toneIcons = {
  error: AlertCircle,
  success: CheckCircle2,
  info: Info,
}

export function FormAlert({ tone, children }: FormAlertProps) {
  const Icon = toneIcons[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-2 rounded-lg border p-3 text-sm leading-relaxed', toneStyles[tone])}
    >
      <Icon
        className={cn('mt-0.5 size-4 shrink-0', tone === 'error' ? 'text-destructive' : 'text-success')}
        aria-hidden="true"
      />
      <div>{children}</div>
    </div>
  )
}
