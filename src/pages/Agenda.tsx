import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, Loader2, Plus } from 'lucide-react'
import { ModulePage } from '@/components/modules/module-page'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/empty-state'
import { api } from '@/lib/api'

const TURNO_LABEL: Record<string, string> = { manha: 'Manhã', tarde: 'Tarde', dia: 'Dia todo' }

export function AgendaPage() {
  return (
    <>
      <ModulePage moduleKey="agenda" />
      <Bloqueios />
    </>
  )
}

function Bloqueios() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const { data, isLoading } = useQuery({ queryKey: ['bloqueios'], queryFn: () => api.agenda.bloqueios.list() })

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      await api.agenda.bloqueios.create({
        data: String(form.get('data') ?? ''),
        turno: String(form.get('turno') ?? 'dia'),
        motivo: String(form.get('motivo') ?? '') || null,
      })
      setModalOpen(false)
      event.currentTarget.reset()
      await queryClient.invalidateQueries({ queryKey: ['bloqueios'] })
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm('Remover este bloqueio?')) return
    await api.agenda.bloqueios.remove(id)
    await queryClient.invalidateQueries({ queryKey: ['bloqueios'] })
  }

  return (
    <>
      <div className="mt-8">
        <PageHeader
          title="Bloqueios da agenda"
          description="Dias em que o médico não opera — novos agendamentos são recusados (409)."
          actions={
            <Button className="h-9 px-4" onClick={() => { setFormError(null); setModalOpen(true) }}>
              <Plus aria-hidden="true" />
              Novo bloqueio
            </Button>
          }
        />
        <Card className="gap-0 py-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/60">
                <tr>
                  {['Data', 'Turno', 'Motivo', 'Ações'].map((c) => (
                    <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-sm text-muted-foreground">Carregando…</td>
                  </tr>
                ) : (data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <EmptyState icon={Ban} title="Nenhum bloqueio" description="Ex.: última sexta do mês (atividade acadêmica), feriados, congressos." className="py-10" />
                    </td>
                  </tr>
                ) : (
                  (data ?? []).map((b) => (
                    <tr key={b.id} className="border-t">
                      <td className="whitespace-nowrap px-4 py-3">{new Date(b.data).toLocaleDateString('pt-BR')}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant="secondary">{TURNO_LABEL[b.turno] ?? b.turno}</Badge>
                      </td>
                      <td className="px-4 py-3">{b.motivo ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Button size="sm" variant="ghost" onClick={() => void onDelete(b.id)}>
                          Remover
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal open={modalOpen} onOpenChange={setModalOpen} title="Novo bloqueio">
        <form onSubmit={(e) => void onCreate(e)} className="flex flex-col gap-4">
          {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-data">Data</Label>
              <Input id="b-data" name="data" type="date" required className="h-10 bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-turno">Turno</Label>
              <select id="b-turno" name="turno" className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="dia">
                <option value="dia">Dia todo</option>
                <option value="manha">Manhã</option>
                <option value="tarde">Tarde</option>
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-motivo">Motivo</Label>
            <Input id="b-motivo" name="motivo" placeholder="Ex.: atividade acadêmica" className="h-10 bg-card" />
          </div>
          <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Bloquear dia'}
          </Button>
        </form>
      </Modal>
    </>
  )
}
