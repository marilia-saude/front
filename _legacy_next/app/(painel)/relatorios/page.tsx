import type { Metadata } from 'next'
import { ModulePage } from '@/components/modules/module-page'

export const metadata: Metadata = {
  title: 'Relatórios',
}

export default function Page() {
  return <ModulePage moduleKey="relatorios" />
}
