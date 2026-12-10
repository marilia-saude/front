import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, FileText, Loader2, Package, Wallet } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { api } from '@/lib/api'
import { SOLICITACAO_STATUS, type SolicitacaoStatus } from '@/lib/types'

export const SOLICITACAO_LABEL: Record<SolicitacaoStatus, string> = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  aguard_doc: 'Aguard. docs',
  autorizada: 'Autorizada',
  docs_enviados: 'Docs enviados',
  docs_recebidos: 'Docs recebidos',
  realizada: 'Realizada',
  faturada: 'Faturada',
  negada: 'Negada',
  cancelada: 'Cancelada',
}

export function SemaforoDot({ cor, motivo }: { cor: string; motivo: string }) {
  const color = cor === 'verde' ? 'bg-success' : cor === 'vermelho' ? 'bg-destructive' : 'bg-amber-500'
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" title={motivo}>
      <span className={`size-2.5 rounded-full ${color}`} aria-hidden="true" />
      {motivo}
    </span>
  )
}

type DrawerProps = {
  cirurgiaId: string | null
  onClose: () => void
  onChanged: () => void
}

export function CirurgiaDrawer({ cirurgiaId, onClose, onChanged }: DrawerProps) {
  const queryClient = useQueryClient()
  const [acting, setActing] = useState(false)
  const [docFile, setDocFile] = useState<File | null>(null)
  const [docSending, setDocSending] = useState(false)

  const solicitacoes = useQuery({
    queryKey: ['cirurgias', 'solicitacoes'],
    queryFn: () => api.cirurgias.solicitacoes(),
    enabled: cirurgiaId !== null,
  })
  const item = (solicitacoes.data ?? []).find((s) => s.id === cirurgiaId) ?? null

  const autorizacoes = useQuery({
    queryKey: ['autorizacoes', cirurgiaId],
    queryFn: () => api.autorizacoes.list({ cirurgiaId: cirurgiaId ?? '' }),
    enabled: cirurgiaId !== null,
  })
  const opme = useQuery({
    queryKey: ['opme', cirurgiaId],
    queryFn: () => api.opme.list(cirurgiaId ?? ''),
    enabled: cirurgiaId !== null,
  })
  const agenda = useQuery({
    queryKey: ['agenda', cirurgiaId],
    queryFn: () => api.agenda.list(cirurgiaId ?? ''),
    enabled: cirurgiaId !== null,
  })
  const financeiro = useQuery({
    queryKey: ['financeiro'],
    queryFn: () => api.financeiro.list(),
    enabled: cirurgiaId !== null,
  })
  const docs = useQuery({
    queryKey: ['arquivos', cirurgiaId],
    queryFn: () => api.arquivos.list(`cirurgias/${cirurgiaId ?? ''}`),
    enabled: cirurgiaId !== null,
  })

  const lancamentos = (financeiro.data ?? []).filter((l) => l.cirurgiaId === cirurgiaId)

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['cirurgias'] })
    await queryClient.invalidateQueries({ queryKey: ['autorizacoes'] })
    await queryClient.invalidateQueries({ queryKey: ['opme'] })
    await queryClient.invalidateQueries({ queryKey: ['agenda'] })
    await queryClient.invalidateQueries({ queryKey: ['financeiro'] })
    await queryClient.invalidateQueries({ queryKey: ['arquivos'] })
    onChanged()
  }

  async function setSolicitacao(solicitacao: SolicitacaoStatus) {
    if (!cirurgiaId) return
    setActing(true)
    try {
      await api.cirurgias.setSolicitacao(cirurgiaId, solicitacao)
      await refresh()
    } finally {
      setActing(false)
    }
  }

  async function setCobranca(cobranca: string) {
    if (!cirurgiaId) return
    setActing(true)
    try {
      await api.cirurgias.setCobranca(cirurgiaId, cobranca)
      await refresh()
    } finally {
      setActing(false)
    }
  }

  async function uploadDoc() {
    if (!cirurgiaId || !docFile) return
    setDocSending(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(docFile)
      })
      await api.arquivos.upload({
        nome: docFile.name,
        pasta: `cirurgias/${cirurgiaId}`,
        contentType: docFile.type || 'application/octet-stream',
        base64,
      })
      setDocFile(null)
      await refresh()
    } finally {
      setDocSending(false)
    }
  }

  return (
    <Modal open={cirurgiaId !== null} onOpenChange={(open) => { if (!open) onClose() }} title="Detalhes da cirurgia">
      {!item ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto pr-1">
          <div>
            <p className="font-heading text-lg font-semibold text-primary">{item.procedimento}</p>
            <p className="text-sm text-muted-foreground">
              {item.pacienteNome} · {item.convenio ?? 'Sem convênio'} · {item.medicoNome}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge>{SOLICITACAO_LABEL[item.solicitacao]}</Badge>
              <Badge variant="secondary">{item.tipo === 'urgencia' ? 'Urgência' : 'Eletiva'}</Badge>
              <Badge variant="outline">Cobrança: {item.cobranca}</Badge>
              <SemaforoDot cor={item.semaforo.cor} motivo={item.semaforo.motivo} />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Mover solicitação</Label>
            <div className="flex flex-wrap gap-1.5">
              {SOLICITACAO_STATUS.filter((s) => s !== item.solicitacao).map((s) => (
                <Button key={s} size="sm" variant="secondary" disabled={acting} onClick={() => void setSolicitacao(s)}>
                  {SOLICITACAO_LABEL[s]}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="cobranca">Cobrança</Label>
            <select
              id="cobranca"
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
              value={item.cobranca}
              disabled={acting}
              onChange={(e) => void setCobranca(e.target.value)}
            >
              <option value="pendente">Pendente</option>
              <option value="faturada">Faturada</option>
              <option value="paga">Paga</option>
              <option value="glosada">Glosada</option>
            </select>
          </div>

          <Section icon={<FileText className="size-4" />} title="Autorizações">
            {(autorizacoes.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma autorização vinculada.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(autorizacoes.data ?? []).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <span>
                      {a.convenio} · guia {a.guia ?? '—'} · <strong>{a.status}</strong>
                    </span>
                    {a.status === 'pendente' && (
                      <span className="flex gap-1">
                        <Button size="sm" variant="secondary" onClick={async () => { await api.autorizacoes.setStatus(a.id, 'aprovada'); await refresh() }}>
                          Aprovar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={async () => { await api.autorizacoes.setStatus(a.id, 'negada'); await refresh() }}>
                          Negar
                        </Button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<Package className="size-4" />} title="OPME">
            {(opme.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum material vinculado.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(opme.data ?? []).map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <span>{o.item} ×{o.quantidade} · <strong>{o.status}</strong></span>
                    {o.status !== 'entregue' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await api.opme.setStatus(o.id, o.status === 'solicitado' ? 'aprovado' : 'entregue')
                          await refresh()
                        }}
                      >
                        Avançar
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<CalendarDays className="size-4" />} title="Agenda">
            {(agenda.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum agendamento.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(agenda.data ?? []).map((a) => (
                  <li key={a.id} className="rounded-lg border p-2.5 text-sm">
                    {new Date(a.data).toLocaleString('pt-BR')} · {a.sala ?? 'Sala a definir'} · <strong>{a.status}</strong>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<Wallet className="size-4" />} title="Financeiro vinculado">
            {lancamentos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum lançamento vinculado a esta cirurgia.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {lancamentos.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <span>{l.descricao} · {l.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                    <Badge variant={l.status === 'pago' ? 'success' : 'muted'}>{l.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={<FileText className="size-4" />} title="Documentos">
            {(docs.data ?? []).filter((d) => !d.isDirectory).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum documento anexado.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(docs.data ?? []).filter((d) => !d.isDirectory).map((d) => (
                  <li key={d.path} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <span className="truncate">{d.fileName}</span>
                    {d.url && (
                      <a href={d.url} target="_blank" rel="noreferrer" className="font-medium text-success hover:underline">
                        Abrir
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex items-center gap-2">
              <Input type="file" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} className="h-10 bg-card" />
              <Button disabled={!docFile || docSending} onClick={() => void uploadDoc()}>
                {docSending ? <Loader2 className="animate-spin" aria-hidden="true" /> : 'Anexar'}
              </Button>
            </div>
          </Section>
        </div>
      )}
    </Modal>
  )
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-background p-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  )
}
