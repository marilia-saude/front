import type { Metadata } from 'next'
import { ModulePage } from '@/components/modules/module-page'

export const metadata: Metadata = {
  title: 'Pacientes',
}

export default function Page() {
  return <ModulePage moduleKey="pacientes" />
}
