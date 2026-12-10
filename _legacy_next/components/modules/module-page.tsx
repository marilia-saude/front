import { ChevronDown, Inbox, Plus, Search } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { modules, type ModuleKey } from '@/lib/modules'

export function ModulePage({ moduleKey }: { moduleKey: ModuleKey }) {
  const config = modules[moduleKey]

  return (
    <>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          <Button className="h-9 px-4">
            <Plus aria-hidden="true" />
            {config.actionLabel}
          </Button>
        }
      />

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <div className="relative md:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label={config.searchPlaceholder}
              placeholder={config.searchPlaceholder}
              className="h-9 bg-background pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2 md:ml-auto">
            {config.filters.map((filter) => (
              <Button key={filter} variant="outline" className="h-9 gap-2 font-normal">
                {filter}
                <ChevronDown className="text-muted-foreground" aria-hidden="true" />
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {config.columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={config.columns.length}>
                  <EmptyState
                    icon={Inbox}
                    title={config.emptyTitle}
                    description={config.emptyDescription}
                    className="py-16"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
          <span>0 registros</span>
          <span>Aguardando integração com o banco de dados</span>
        </div>
      </Card>
    </>
  )
}
