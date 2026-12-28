import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

type DialogStateProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export type ModalSize = 'md' | 'lg' | 'xl'

const SIZE_CLASS: Record<ModalSize, string> = {
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

function Shell({
  open,
  onOpenChange,
  children,
  label,
  size = 'md',
}: DialogStateProps & { label: string; size?: ModalSize }) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false)
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onOpenChange])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={label}>
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 cursor-default bg-primary/50"
        onClick={() => onOpenChange(false)}
      />
      <div
        className={cn(
          'relative max-h-[92vh] w-full overflow-y-auto rounded-xl border bg-card p-6 text-card-foreground shadow-xl',
          SIZE_CLASS[size],
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function AlertDialog({ open, onOpenChange, children }: DialogStateProps) {
  return (
    <Shell open={open} onOpenChange={onOpenChange} label="Confirmação">
      {children}
    </Shell>
  )
}

export function AlertDialogHeader({ className, ...props }: { className?: string; children: ReactNode }) {
  return <div className={cn('mb-3 flex flex-col gap-1', className)} {...props} />
}

export function AlertDialogTitle({ className, ...props }: { className?: string; children: ReactNode }) {
  return (
    <h2 className={cn('font-heading text-lg font-semibold tracking-tight', className)} {...props} />
  )
}

export function AlertDialogDescription({ className, ...props }: { className?: string; children: ReactNode }) {
  return <p className={cn('text-sm leading-relaxed text-muted-foreground', className)} {...props} />
}

export function AlertDialogFooter({ className, ...props }: { className?: string; children: ReactNode }) {
  return <div className={cn('mt-5 flex justify-end gap-2', className)} {...props} />
}

export function AlertDialogCancel({
  children,
  ...props
}: {
  children: ReactNode
  disabled?: boolean
  onClick?: () => void
}) {
  return (
    <Button variant="outline" {...props}>
      {children}
    </Button>
  )
}

export function Modal({
  open,
  onOpenChange,
  title,
  children,
  size = 'md',
}: DialogStateProps & { title: string; children: ReactNode; size?: ModalSize }) {
  return (
    <Shell open={open} onOpenChange={onOpenChange} label={title} size={size}>
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>
      </div>
      {children}
    </Shell>
  )
}
