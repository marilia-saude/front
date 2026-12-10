import { cn } from '@/lib/utils'

type BrandLogoProps = {
  className?: string
  variant?: 'light' | 'dark'
  showText?: boolean
}

export function BrandLogo({
  className,
  variant = 'dark',
  showText = true,
}: BrandLogoProps) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        aria-hidden="true"
        className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-success font-heading text-sm font-bold tracking-tight text-success-foreground shadow-sm"
      >
        MM
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-sidebar bg-white" />
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span
            className={cn(
              'font-heading text-base font-semibold tracking-tight',
              variant === 'light' ? 'text-white' : 'text-primary',
            )}
          >
            MM Gestão Médica
          </span>
          <span
            className={cn(
              'text-xs',
              variant === 'light' ? 'text-sidebar-foreground/70' : 'text-muted-foreground',
            )}
          >
            Secretariado e cirurgias
          </span>
        </div>
      )}
    </div>
  )
}
