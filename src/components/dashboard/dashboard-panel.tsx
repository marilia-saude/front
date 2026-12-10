import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type DashboardPanelProps = {
  title: string
  description: string
  href: string
  emptyIcon: LucideIcon
  emptyTitle: string
  emptyDescription: string
  isLoading?: boolean
  items?: { id: string; primary: string; secondary?: string }[]
}

export function DashboardPanel({
  title,
  description,
  href,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  isLoading,
  items,
}: DashboardPanelProps) {
  const hasItems = (items?.length ?? 0) > 0

  return (
    <Card className="gap-0">
      <CardHeader className="border-b pb-4">
        <CardTitle className="text-primary">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Link
            to={href}
            className="inline-flex items-center gap-1 text-xs font-medium text-success hover:underline"
          >
            Ver todos
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </CardAction>
      </CardHeader>
      {isLoading ? (
        <p className="px-6 py-8 text-sm text-muted-foreground">Carregando…</p>
      ) : hasItems ? (
        <CardContent className="px-0 py-0">
          <ul className="divide-y">
            {items!.slice(0, 5).map((item) => (
              <li key={item.id} className="px-6 py-3">
                <p className="truncate text-sm font-medium">{item.primary}</p>
                {item.secondary && (
                  <p className="truncate text-xs text-muted-foreground">{item.secondary}</p>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      ) : (
        <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
      )}
    </Card>
  )
}
