import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type DashboardPanelProps = {
  title: string
  description: string
  href: string
  emptyIcon: LucideIcon
  emptyTitle: string
  emptyDescription: string
}

export function DashboardPanel({
  title,
  description,
  href,
  emptyIcon,
  emptyTitle,
  emptyDescription,
}: DashboardPanelProps) {
  return (
    <Card className="gap-0">
      <CardHeader className="border-b pb-4">
        <CardTitle className="text-primary">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-medium text-success hover:underline"
          >
            Ver todos
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </CardAction>
      </CardHeader>
      <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} />
    </Card>
  )
}
