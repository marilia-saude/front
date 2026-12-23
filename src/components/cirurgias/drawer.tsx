import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, FileText, History, Loader2, Package, Wallet } from 'lucide-react'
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
    queryKey: ['arquivos', 'cirurgia', cirurgiaId],
    queryFn: () =>
      api.arquivos.list({
        medicoId: item?.medicoId,
        pacienteId: item?.pacienteId,
        limit: 100,
      }),
    enabled: Boolean(item),
  })
  const evolucoes = useQuery({
    queryKey: ['evolucoes', cirurgiaId],
    queryFn: () => api.cirurgias.evolucoes.list(cirurgiaId ?? ''),
    enabled: cirurgiaId !== null,
  })
  const [novaEvolucao, setNovaEvolucao] = useState('')
  const [savingEvolucao, setSavingEvolucao] = useState(false)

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

  async function salvarEvolucao() {
    if (!cirurgiaId || novaEvolucao.trim().length < 2) return
    setSavingEvolucao(true)
    try {
      await api.cirurgias.evolucoes.create(cirurgiaId, novaEvolucao.trim())
      setNovaEvolucao('')
      await refresh()
    } finally {
      setSavingEvolucao(false)
    }
  }

  async function salvarDados(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cirurgiaId) return
    setActing(true)
    try {
      const form = new FormData(event.currentTarget)
      await api.cirurgias.update(cirurgiaId, {
        guia: String(form.get('guia') ?? '') || null,
        validadeAut: String(form.get('validadeAut') ?? '') || null,
        envio: (String(form.get('envio') ?? '') || null) as 'plataforma' | 'email' | null,
        repasse: String(form.get('repasse') ?? '') || null,
        motivo: String(form.get('motivo') ?? '') || null,
      } as Partial<import('@/lib/types').Cirurgia>)
      await refresh()
    } finally {
      setActing(false)
    }
  }

  async function uploadDoc() {
    if (!item || !docFile) return
    setDocSending(true)
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result).split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(docFile)
      })
      await api.arquivos.upload({
        nomeOriginal: docFile.name,
        contentType: docFile.type || 'application/octet-stream',
        base64,
        tipo: 'documento',
        medicoId: item.medicoId,
        pacienteId: item.pacienteId,
        hospital: item.hospital ?? undefined,
        data: new Date().toISOString().slice(0, 10),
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

          <Section icon={<History className="size-4" />} title="Evolução do caso">
            <div className="flex gap-2">
              <Input
                placeholder="Ex.: 07/12 - EM ANALISE NO CONVENIO (ME)"
                className="h-9 bg-card"
                value={novaEvolucao}
                onChange={(e) => setNovaEvolucao(e.target.value)}
              />
              <Button disabled={novaEvolucao.trim().length < 2 || savingEvolucao} onClick={() => void salvarEvolucao()}>
                {savingEvolucao ? <Loader2 className="animate-spin" aria-hidden="true" /> : 'Registrar'}
              </Button>
            </div>
            {(evolucoes.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum registro ainda.</p>
            ) : (
              <ol className="relative mt-1 flex flex-col gap-3 border-l pl-4">
                {(evolucoes.data ?? []).map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-card bg-success" aria-hidden="true" />
                    <p>{e.texto}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(e.createdAt).toLocaleDateString('pt-BR')} · {e.autor}
                      {e.automatica ? ' · automático' : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section icon={<FileText className="size-4" />} title="Dados da solicitação">
            <form onSubmit={(e) => void salvarDados(e)} className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="d-guia">Guia / Protocolo</Label>
                <Input id="d-guia" name="guia" defaultValue={item.guia ?? ''} placeholder="Nº do aviso/protocolo" className="h-9 bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="d-validade">Validade da aut.</Label>
                <Input id="d-validade" name="validadeAut" type="date" defaultValue={item.validadeAut ? item.validadeAut.slice(0, 10) : ''} className="h-9 bg-card" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="d-envio">Envio</Label>
                <select id="d-envio" name="envio" defaultValue={item.envio ?? ''} className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm outline-none">
                  <option value="">—</option>
                  <option value="plataforma">Plataforma</option>
                  <option value="email">E-mail</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="d-repasse">Repasse</Label>
                <Input id="d-repasse" name="repasse" defaultValue={item.repasse ?? ''} placeholder="Ex.: HOSPITAL" className="h-9 bg-card" />
              </div>
              <div className="col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="d-motivo">Motivo (negada / cancelada)</Label>
                <Input id="d-motivo" name="motivo" defaultValue={item.motivo ?? ''} placeholder="Ex.: paciente desistiu" className="h-9 bg-card" />
              </div>
              <div className="col-span-2">
                <Button type="submit" size="sm" disabled={acting}>Salvar dados</Button>
              </div>
            </form>
          </Section>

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
            {(docs.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum documento anexado.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(docs.data ?? []).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                    <span className="truncate" title={d.nomeOriginal}>
                      {d.nomeOriginal}
                      <span className="ml-1 text-xs text-muted-foreground">
                        · {d.tipo} · {new Date(d.data).toLocaleDateString('pt-BR')}
                      </span>
                    </span>
                    {d.cdnUrl && (
                      <a href={d.cdnUrl} target="_blank" rel="noreferrer" className="font-medium text-success hover:underline">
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
