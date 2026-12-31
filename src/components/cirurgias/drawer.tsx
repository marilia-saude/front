import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CalendarDays, CheckCircle2, Clock, FileDown, FileText, History, Loader2, Package, Pencil, Trash2, Wallet } from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { DangerZone } from '@/components/modules/record-dialog'
import { abrirArquivoSalvo, api } from '@/lib/api'
import { fileToBase64, formatBytes, validarAnexo } from '@/lib/anexos'
import { printHtml } from '@/lib/print'
import { buildRelatorioCirurgiasHtml } from '@/lib/reports'
import { SOLICITACAO_STATUS, type SolicitacaoStatus } from '@/lib/types'
import { statusBadgeStyle } from '@/lib/status-colors'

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

type PendingRemove = {
  title: string
  message: string
  run: () => Promise<void>
}

export function CirurgiaDrawer({ cirurgiaId, onClose, onChanged }: DrawerProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const role = useAuth((state) => state.user?.type ?? 'user')
  const isAdmin = role === 'admin'
  const isMedico = role === 'medico'
  const canExportPdf = role === 'admin' || role === 'user'
  const [acting, setActing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [docQueue, setDocQueue] = useState<
    Array<{ key: string; name: string; size: number; status: 'pending' | 'uploading' | 'done' | 'error'; message?: string }>
  >([])
  const [docsUploading, setDocsUploading] = useState(false)
  type UploadTarget = { cirurgiaId: string; pacienteId: string; medicoId: string; hospital: string | undefined }
  const uploadQueueRef = useRef<Array<{ key: string; file: File; target: UploadTarget }>>([])
  const currentUploadRef = useRef<string | null>(null)
  const uploadRunningRef = useRef(false)
  const mountedRef = useRef(true)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [pendingRemove, setPendingRemove] = useState<PendingRemove | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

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
    enabled: cirurgiaId !== null && isAdmin,
  })
  const docs = useQuery({
    queryKey: ['arquivos', 'cirurgia', cirurgiaId],
    queryFn: () =>
      api.arquivos.list({
        cirurgiaId: cirurgiaId ?? undefined,
        limit: 5000,
      }),
    enabled: Boolean(item) && Boolean(cirurgiaId),
  })
  const evolucoes = useQuery({
    queryKey: ['evolucoes', cirurgiaId],
    queryFn: () => api.cirurgias.evolucoes.list(cirurgiaId ?? ''),
    enabled: cirurgiaId !== null,
  })
  const [novaEvolucao, setNovaEvolucao] = useState('')
  const [savingEvolucao, setSavingEvolucao] = useState(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    // Troca de cirurgia: descarta itens ainda não iniciados (o que já está em voo
    // termina no alvo capturado nele) e limpa a fila visual.
    uploadQueueRef.current = uploadQueueRef.current.filter((e) => e.key === currentUploadRef.current)
    setDocQueue([])
  }, [cirurgiaId])

  const lancamentos = isAdmin ? (financeiro.data ?? []).filter((l) => l.cirurgiaId === cirurgiaId) : []

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['cirurgias'] })
    await queryClient.invalidateQueries({ queryKey: ['autorizacoes'] })
    await queryClient.invalidateQueries({ queryKey: ['opme'] })
    await queryClient.invalidateQueries({ queryKey: ['agenda'] })
    await queryClient.invalidateQueries({ queryKey: ['financeiro'] })
    await queryClient.invalidateQueries({ queryKey: ['arquivos'] })
    onChanged()
  }

  async function runAction(action: () => Promise<void>) {
    setError(null)
    setActing(true)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a ação.')
    } finally {
      setActing(false)
    }
  }

  function setSolicitacao(solicitacao: SolicitacaoStatus) {
    if (!cirurgiaId) return
    return runAction(async () => {
      await api.cirurgias.setSolicitacao(cirurgiaId, solicitacao)
      await refresh()
    })
  }

  function setCobranca(cobranca: string) {
    if (!cirurgiaId) return
    return runAction(async () => {
      await api.cirurgias.setCobranca(cirurgiaId, cobranca)
      await refresh()
    })
  }

  function alternarFlag(campo: 'liminar' | 'parcial', valor: boolean) {
    if (!cirurgiaId) return
    return runAction(async () => {
      await api.cirurgias.update(cirurgiaId, { [campo]: valor })
      await refresh()
    })
  }

  function alternarOpme(temOpme: boolean) {
    if (!cirurgiaId) return
    // Sem a lista de OPME carregada não dá para saber se existem itens para confirmar.
    if (opme.isLoading || opme.isError || !opme.data) {
      setError('Aguarde o carregamento dos itens de OPME para alterar esta opção.')
      return
    }
    if (!temOpme && opme.data.length > 0) {
      if (
        !window.confirm(
          'Existem itens de OPME vinculados. Ao marcar “OPME: Não”, esses itens serão removidos. Continuar?',
        )
      ) {
        return
      }
    }
    return runAction(async () => {
      await api.cirurgias.update(cirurgiaId, temOpme ? { temOpme: true } : { temOpme: false, opme: [] })
      await refresh()
    })
  }

  async function salvarEvolucao() {
    if (!cirurgiaId || novaEvolucao.trim().length < 2) return
    setError(null)
    setSavingEvolucao(true)
    try {
      await api.cirurgias.evolucoes.create(cirurgiaId, novaEvolucao.trim())
      setNovaEvolucao('')
      await refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar a evolução.')
    } finally {
      setSavingEvolucao(false)
    }
  }

  async function salvarDados(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cirurgiaId || !item || isMedico) return
    const form = new FormData(event.currentTarget)
    const nextEntrada = String(form.get('dataEntrada') ?? '')
    const nextHosp = String(form.get('vencimentoHospital') ?? '')
    const nextConv = String(form.get('vencimentoConvenio') ?? '')
    const values: Partial<import('@/lib/types').Cirurgia> = {
      dataEntrada: nextEntrada || null,
      liminar: form.get('liminar') === 'sim',
      parcial: form.get('parcial') === 'sim',
    }
    // Só envia o vencimento se o usuário o alterou; caso contrário a API recalcula
    // a partir da nova data de envio (dias úteis).
    if (nextHosp !== (item.vencimentoHospital ?? '')) {
      values.vencimentoHospital = nextHosp || null
    }
    if (nextConv !== (item.vencimentoConvenio ?? '')) {
      values.vencimentoConvenio = nextConv || null
    }
    if (!isMedico) {
      values.guia = String(form.get('guia') ?? '') || null
      values.validadeAut = String(form.get('validadeAut') ?? '') || null
      values.envio = (String(form.get('envio') ?? '') || null) as 'plataforma' | 'email' | null
      values.motivo = String(form.get('motivo') ?? '') || null
    }
    if (isAdmin) values.repasse = String(form.get('repasse') ?? '') || null
    await runAction(async () => {
      await api.cirurgias.update(cirurgiaId, values as Partial<import('@/lib/types').Cirurgia>)
      await refresh()
    })
  }

  async function exportarPdfIndividual() {
    if (!cirurgiaId) return
    setError(null)
    setPdfLoading(true)
    try {
      const dados = await api.relatorios.porCirurgia(cirurgiaId)
      printHtml(buildRelatorioCirurgiasHtml(dados, { individual: true }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível gerar o PDF desta cirurgia.')
    } finally {
      setPdfLoading(false)
    }
  }

  function enqueueDocs(files: FileList | null) {
    if (!item || !files || files.length === 0) return
    setError(null)
    const arr = Array.from(files)
    const base = `doc-${Date.now()}`
    const entries = arr.map((file, index) => ({
      key: `${base}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      file,
    }))
    const target: UploadTarget = {
      cirurgiaId: item.id,
      pacienteId: item.pacienteId,
      medicoId: item.medicoId ?? '',
      hospital: item.hospital ?? undefined,
    }
    const uiItems = entries.map(({ key, file }) => {
      const problema = validarAnexo(file)
      return {
        key,
        name: file.name,
        size: file.size,
        status: (problema ? 'error' : 'pending') as 'pending' | 'error',
        ...(problema ? { message: problema } : {}),
      }
    })
    setDocQueue((prev) => [
      ...prev.filter((x) => x.status === 'error' || x.status === 'pending' || x.status === 'uploading'),
      ...uiItems,
    ])
    for (const entry of entries) {
      if (!validarAnexo(entry.file)) uploadQueueRef.current.push({ ...entry, target })
    }
    void runDocQueue()
  }

  async function runDocQueue() {
    if (uploadRunningRef.current) return
    uploadRunningRef.current = true
    setDocsUploading(true)
    try {
      while (uploadQueueRef.current.length > 0) {
        const next = uploadQueueRef.current.shift()
        if (!next) break
        currentUploadRef.current = next.key
        if (mountedRef.current) {
          setDocQueue((prev) => prev.map((x) => (x.key === next.key ? { ...x, status: 'uploading' } : x)))
        }
        try {
          const base64 = await fileToBase64(next.file)
          // Cada item carrega o próprio alvo (cirurgia/paciente/médico capturados no enfileiramento),
          // evitando que uma troca de cirurgia desvie o arquivo para outra solicitação.
          await api.arquivos.upload({
            nomeOriginal: next.file.name,
            contentType: next.file.type || 'application/octet-stream',
            base64,
            tipo: 'OUTROS DOCUMENTOS',
            medicoId: next.target.medicoId,
            pacienteId: next.target.pacienteId,
            cirurgiaId: next.target.cirurgiaId,
            hospital: next.target.hospital,
            data: new Date().toISOString().slice(0, 10),
          })
          if (mountedRef.current) {
            setDocQueue((prev) => prev.map((x) => (x.key === next.key ? { ...x, status: 'done' } : x)))
          }
          await refresh()
        } catch (cause) {
          if (mountedRef.current) {
            setDocQueue((prev) =>
              prev.map((x) =>
                x.key === next.key
                  ? {
                      ...x,
                      status: 'error',
                      message: cause instanceof Error ? cause.message : 'Falha ao enviar o arquivo.',
                    }
                  : x,
              ),
            )
          }
        } finally {
          currentUploadRef.current = null
        }
      }
    } finally {
      uploadRunningRef.current = false
      if (mountedRef.current) {
        setDocsUploading(false)
        // Sucessos saem da fila; somente erros (e itens ainda por processar) permanecem visíveis.
        setDocQueue((prev) => prev.filter((x) => x.status !== 'done'))
      }
    }
  }

  async function confirmRemove() {
    if (!pendingRemove) return
    setRemoveError(null)
    setRemoveBusy(true)
    try {
      await pendingRemove.run()
      setPendingRemove(null)
      await refresh()
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : 'Não foi possível remover o vínculo.')
    } finally {
      setRemoveBusy(false)
    }
  }

  return (
    <>
      <Modal
        open={cirurgiaId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setError(null)
            setPendingRemove(null)
            // Descarta itens ainda não iniciados; o que já está em voo termina no alvo dele.
            uploadQueueRef.current = uploadQueueRef.current.filter((e) => e.key === currentUploadRef.current)
            setDocQueue([])
            onClose()
          }
        }}
        title="Detalhes da cirurgia"
        size="lg"
      >
        {!item ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <div className="flex max-h-[74vh] flex-col gap-5 overflow-y-auto pr-1">
            <div>
              <p className="font-heading text-lg font-semibold text-primary">
                {item.procedimento || (item.rascunho ? 'Rascunho' : '—')}
              </p>
              <p className="text-sm text-muted-foreground">
                {item.pacienteNome} · {item.convenio ?? 'Sem convênio'} · {item.medicoNome}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge style={statusBadgeStyle(item.solicitacao)}>{SOLICITACAO_LABEL[item.solicitacao]}</Badge>
                <Badge variant="secondary">{item.tipo === 'urgencia' ? 'Urgência' : 'Eletiva'}</Badge>
                {item.rascunho ? <Badge variant="muted">Rascunho</Badge> : null}
                {!isMedico ? <Badge variant="outline">Cobrança: {item.cobranca}</Badge> : null}
                <Badge
                  className={item.temOpme ? 'border-transparent font-semibold' : undefined}
                  style={item.temOpme ? { backgroundColor: '#1FAD7D', color: '#04241A' } : undefined}
                  variant={item.temOpme ? undefined : 'muted'}
                >
                  OPME: {item.temOpme ? 'Sim' : 'Não'}
                </Badge>
                {item.liminar ? <Badge className="border-violet-300 bg-violet-500/10 text-violet-700">Liminar</Badge> : null}
                {item.parcial ? <Badge className="border-indigo-300 bg-indigo-500/10 text-indigo-700">Parcial</Badge> : null}
                {item.atrasoHospital ? <Badge className="border-red-300 bg-red-500/10 text-red-700">Atraso hospital</Badge> : null}
                {item.atrasoConvenio ? <Badge className="border-amber-300 bg-amber-500/10 text-amber-700">Atraso convênio</Badge> : null}
                <SemaforoDot cor={item.semaforo.cor} motivo={item.semaforo.motivo} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onClose()
                    navigate(`/cirurgias/${item.id}/editar`)
                  }}
                >
                  <Pencil aria-hidden="true" />
                  Editar formulário
                </Button>
                {canExportPdf && (
                  <Button size="sm" variant="outline" disabled={pdfLoading} onClick={() => void exportarPdfIndividual()}>
                    {pdfLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
                    {pdfLoading ? 'Gerando PDF…' : 'Baixar PDF desta cirurgia'}
                  </Button>
                )}
                {isAdmin && <span className="text-xs text-muted-foreground">OPME:</span>}
                {isAdmin && <div className="flex rounded-lg border bg-card p-0.5">
                  <Button
                    size="sm"
                    variant={item.temOpme ? 'secondary' : 'ghost'}
                    disabled={acting || opme.isLoading || opme.isError || !opme.data}
                    onClick={() => void alternarOpme(true)}
                  >
                    Sim
                  </Button>
                  <Button
                    size="sm"
                    variant={!item.temOpme ? 'secondary' : 'ghost'}
                    disabled={acting || opme.isLoading || opme.isError || !opme.data}
                    onClick={() => void alternarOpme(false)}
                  >
                    Não
                  </Button>
                </div>}
                {!isMedico && (
                  <>
                    <span className="text-xs text-muted-foreground">Liminar:</span>
                    <div className="flex rounded-lg border bg-card p-0.5">
                      <Button
                        size="sm"
                        variant={item.liminar ? 'secondary' : 'ghost'}
                        disabled={acting}
                        onClick={() => void alternarFlag('liminar', true)}
                      >
                        Sim
                      </Button>
                      <Button
                        size="sm"
                        variant={!item.liminar ? 'secondary' : 'ghost'}
                        disabled={acting}
                        onClick={() => void alternarFlag('liminar', false)}
                      >
                        Não
                      </Button>
                    </div>
                    <span className="text-xs text-muted-foreground">Parcial:</span>
                    <div className="flex rounded-lg border bg-card p-0.5">
                      <Button
                        size="sm"
                        variant={item.parcial ? 'secondary' : 'ghost'}
                        disabled={acting}
                        onClick={() => void alternarFlag('parcial', true)}
                      >
                        Sim
                      </Button>
                      <Button
                        size="sm"
                        variant={!item.parcial ? 'secondary' : 'ghost'}
                        disabled={acting}
                        onClick={() => void alternarFlag('parcial', false)}
                      >
                        Não
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}

            {!isMedico && (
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
            )}

            {role !== 'assistent' && !isMedico && (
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
            )}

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

            {!isMedico && (
            <Section icon={<FileText className="size-4" />} title="Dados da solicitação">
              <form
                key={`${item.id}-${item.dataEntrada ?? ''}-${item.vencimentoHospital ?? ''}-${item.vencimentoConvenio ?? ''}`}
                onSubmit={(e) => void salvarDados(e)}
                className="grid grid-cols-2 gap-3"
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="d-entrada">Data de envio</Label>
                  <Input id="d-entrada" name="dataEntrada" type="date" defaultValue={item.dataEntrada ? item.dataEntrada.slice(0, 10) : ''} className="h-9 bg-card" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="d-venc-hosp">Venc. hospital</Label>
                  <Input id="d-venc-hosp" name="vencimentoHospital" type="date" defaultValue={item.vencimentoHospital ? item.vencimentoHospital.slice(0, 10) : ''} className="h-9 bg-card" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="d-venc-conv">Venc. convênio</Label>
                  <Input id="d-venc-conv" name="vencimentoConvenio" type="date" defaultValue={item.vencimentoConvenio ? item.vencimentoConvenio.slice(0, 10) : ''} className="h-9 bg-card" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="d-liminar">Liminar</Label>
                    <select id="d-liminar" name="liminar" defaultValue={item.liminar ? 'sim' : 'nao'} className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm outline-none">
                      <option value="nao">Não</option>
                      <option value="sim">Sim</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="d-parcial">Parcial</Label>
                    <select id="d-parcial" name="parcial" defaultValue={item.parcial ? 'sim' : 'nao'} className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm outline-none">
                      <option value="nao">Não</option>
                      <option value="sim">Sim</option>
                    </select>
                  </div>
                </div>
                {!isMedico && (
                  <>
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
                    {isAdmin ? (
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="d-repasse">Repasse</Label>
                        <Input id="d-repasse" name="repasse" defaultValue={item.repasse ?? ''} placeholder="Ex.: HOSPITAL" className="h-9 bg-card" />
                      </div>
                    ) : null}
                    <div className="col-span-2 flex flex-col gap-1.5">
                      <Label htmlFor="d-motivo">Motivo (negada / cancelada)</Label>
                      <Input id="d-motivo" name="motivo" defaultValue={item.motivo ?? ''} placeholder="Ex.: paciente desistiu" className="h-9 bg-card" />
                    </div>
                  </>
                )}
                <div className="col-span-2">
                  <Button type="submit" size="sm" disabled={acting}>Salvar dados</Button>
                </div>
              </form>
            </Section>
            )}

            <Section icon={<FileText className="size-4" />} title="Dados do formulário">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-3">
                <Info label="Data de envio" value={item.dataEntrada} />
                <Info
                  label="Venc. hospital"
                  value={item.vencimentoHospital ? `${item.vencimentoHospital}${item.atrasoHospital ? ` (atraso ${item.diasAtrasoHospital}d)` : ''}` : null}
                />
                <Info
                  label="Venc. convênio"
                  value={item.vencimentoConvenio ? `${item.vencimentoConvenio}${item.atrasoConvenio ? ` (atraso ${item.diasAtrasoConvenio}d)` : ''}` : null}
                />
                <Info label="Liminar" value={item.liminar ? 'Sim' : 'Não'} />
                <Info label="Parcial" value={item.parcial ? 'Sim' : 'Não'} />
                <Info label="Horário previsto" value={item.horaPrevista} />
                <Info label="Duração" value={item.duracao} />
                <Info label="Bloco" value={item.bloco} />
                <Info label="Técnica" value={item.tecnica} />
                <Info label="Região" value={item.regiao} />
                <Info label="Regime" value={item.regime} />
                <Info label="Diárias" value={item.diarias} />
                <Info label="Procedência" value={item.procedencia} />
                <Info label="Código do atendimento" value={item.codigoAtendimento} />
                <Info label="Acomodação" value={item.acomodacao} />
                <Info label="Classificação gestacional" value={item.classificacaoGestacional} />
                <Info label="Idade gestacional" value={item.idadeGestacional} />
                <Info
                  label="Alérgico a látex?"
                  value={item.alergicoLatex === true ? 'Sim' : item.alergicoLatex === false ? 'Não' : null}
                />
                <Info
                  label="Necessidades especiais?"
                  value={
                    item.necessidadesEspeciais === true
                      ? 'Sim'
                      : item.necessidadesEspeciais === false
                        ? 'Não'
                        : null
                  }
                />
              </dl>
              {item.observacoesMedico ? (
                <p className="text-sm">
                  <span className="text-muted-foreground">Observações do médico: </span>
                  {item.observacoesMedico}
                </p>
              ) : null}
              {item.indicacaoClinica ? (
                <p className="text-sm">
                  <span className="text-muted-foreground">Indicação clínica: </span>
                  {item.indicacaoClinica}
                </p>
              ) : null}
              {(item.procedimentos ?? []).length > 0 ? (
                <div className="text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Procedimentos</p>
                  <ul className="mt-1 list-disc pl-5">
                    {(item.procedimentos ?? []).map((p, index) => (
                      <li key={`${p.nome}-${index}`}>
                        {p.nome}
                        {p.lateralidade ? ` · ${p.lateralidade}` : ''} · Qtd {p.quantidade}
                        {p.particular ? ' · Particular' : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {(item.equipamentos ?? []).length > 0 ? (
                <div className="text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Equipamentos</p>
                  <ul className="mt-1 list-disc pl-5">
                    {(item.equipamentos ?? []).map((e, index) => (
                      <li key={`${e.equipamento}-${index}`}>
                        {e.equipamento || 'Equipamento'} · Qtd {e.quantidade}
                        {e.observacoes ? ` · ${e.observacoes}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {(item.sangue ?? []).length > 0 ? (
                <div className="text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Sangue e hemoderivados
                  </p>
                  <ul className="mt-1 list-disc pl-5">
                    {(item.sangue ?? []).map((s, index) => (
                      <li key={`${s.item}-${index}`}>
                        {s.item} · Qtd {s.quantidade}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {(item.caixas ?? []).length > 0 ? (
                <div className="text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Caixas</p>
                  <ul className="mt-1 list-disc pl-5">
                    {(item.caixas ?? []).map((c, index) => (
                      <li key={`${c.caixa}-${index}`}>
                        {c.caixa || 'Caixa'} · Qtd {c.quantidade}
                        {c.observacoes ? ` · ${c.observacoes}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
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
                      <span className="flex gap-1">
                        {a.status === 'pendente' && !isMedico && (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() =>
                                void runAction(async () => {
                                  await api.autorizacoes.setStatus(a.id, 'aprovada')
                                  await refresh()
                                })
                              }
                            >
                              Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                void runAction(async () => {
                                  await api.autorizacoes.setStatus(a.id, 'negada')
                                  await refresh()
                                })
                              }
                            >
                              Negar
                            </Button>
                          </>
                        )}
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Remover autorização"
                            onClick={() => {
                              setRemoveError(null)
                              setPendingRemove({
                                title: 'Remover autorização',
                                message: 'Remover esta autorização vinculada à cirurgia? A cirurgia não será excluída.',
                                run: async () => {
                                  await api.autorizacoes.remove(a.id)
                                },
                              })
                            }}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        )}
                      </span>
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
                      <span>
                        {o.item} ×{o.quantidade} · <strong>{o.status}</strong>
                        {o.descricao ? (
                          <span className="block text-xs text-muted-foreground">Descrição: {o.descricao}</span>
                        ) : null}
                        {o.fornecedor ? (
                          <span className="block text-xs text-muted-foreground">Fornecedor: {o.fornecedor}</span>
                        ) : null}
                      </span>
                      <span className="flex gap-1">
                        {o.status !== 'entregue' && !isMedico && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              void runAction(async () => {
                                await api.opme.setStatus(o.id, o.status === 'solicitado' ? 'aprovado' : 'entregue')
                                await refresh()
                              })
                            }
                          >
                            Avançar
                          </Button>
                        )}
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label="Remover item OPME"
                            onClick={() => {
                              setRemoveError(null)
                              setPendingRemove({
                                title: 'Remover item OPME',
                                message: `Remover o material "${o.item}" vinculado à cirurgia?`,
                                run: async () => {
                                  await api.opme.remove(o.id)
                                },
                              })
                            }}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        )}
                      </span>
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
                    <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                      <span>
                        {new Date(a.data).toLocaleString('pt-BR')} · {a.sala ?? 'Sala a definir'} · <strong>{a.status}</strong>
                      </span>
                      {isAdmin && (
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Remover agendamento"
                          onClick={() => {
                            setRemoveError(null)
                            setPendingRemove({
                              title: 'Remover agendamento',
                              message: 'Remover este agendamento da cirurgia? A cirurgia não será excluída.',
                              run: async () => {
                                await api.agenda.remove(a.id)
                              },
                            })
                          }}
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            {isAdmin ? (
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
            ) : null}

            <Section icon={<FileText className="size-4" />} title="Documentos">
              {(docs.data ?? []).length === 0 && docQueue.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum documento anexado.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(docs.data ?? []).map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                      <span className="min-w-0 truncate" title={d.nomeOriginal}>
                        {d.nomeOriginal}
                        <span className="ml-1 text-xs text-muted-foreground">
                          · {d.tipo} · {new Date(d.data).toLocaleDateString('pt-BR')}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null)
                            void abrirArquivoSalvo(d.id).catch((cause: unknown) =>
                              setError(cause instanceof Error ? cause.message : 'Não foi possível abrir o arquivo.'),
                            )
                          }}
                          className="rounded px-1.5 py-0.5 font-medium text-success hover:bg-success/10"
                        >
                          Abrir
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            aria-label={`Excluir documento ${d.nomeOriginal}`}
                            className="rounded p-1 text-destructive hover:bg-destructive/10"
                            onClick={() => {
                              setRemoveError(null)
                              setPendingRemove({
                                title: 'Excluir documento',
                                message: `Excluir o documento "${d.nomeOriginal}"? Esta ação é permanente.`,
                                run: async () => {
                                  await api.arquivos.remove(d.id)
                                },
                              })
                            }}
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex flex-col gap-2">
                <Input
                  type="file"
                  multiple
                  aria-label="Selecionar arquivos para anexar"
                  onChange={(e) => {
                    enqueueDocs(e.target.files)
                    e.target.value = ''
                  }}
                  className="h-10 bg-card"
                />
                <p className="text-xs text-muted-foreground">
                  Selecione um ou vários arquivos (PDF, imagens, documentos…). Sem limite de quantidade; os arquivos
                  são enviados em fila e você acompanha o progresso abaixo.
                </p>
                {docQueue.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {docQueue.map((u) => (
                      <li
                        key={u.key}
                        className="flex items-start justify-between gap-2 rounded border bg-card px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {u.status === 'pending' && (
                            <Clock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          )}
                          {u.status === 'uploading' && (
                            <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
                          )}
                          {u.status === 'done' && (
                            <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden="true" />
                          )}
                          {u.status === 'error' && (
                            <AlertCircle className="size-3.5 shrink-0 text-destructive" aria-hidden="true" />
                          )}
                          <span className="truncate" title={u.name}>
                            {u.name} <span className="text-muted-foreground">· {formatBytes(u.size)}</span>
                          </span>
                        </span>
                        <span
                          className={
                            u.status === 'error'
                              ? 'shrink-0 text-right font-medium text-destructive'
                              : u.status === 'done'
                                ? 'shrink-0 font-medium text-success'
                                : 'shrink-0 text-muted-foreground'
                          }
                        >
                          {u.status === 'pending'
                            ? 'Na fila…'
                            : u.status === 'uploading'
                              ? 'Enviando…'
                              : u.status === 'done'
                                ? 'Enviado'
                                : (u.message ?? 'Erro ao enviar')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {docsUploading && (
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    Enviando arquivos…
                  </p>
                )}
                {docQueue.some((x) => x.status === 'error' && x.key.startsWith('doc-')) && (
                  <button
                    type="button"
                    className="self-start text-xs text-muted-foreground hover:underline"
                    onClick={() => setDocQueue((prev) => prev.filter((x) => x.status !== 'error'))}
                  >
                    Limpar avisos de erro
                  </button>
                )}
              </div>
            </Section>

            {isAdmin ? (
              <DangerZone
                description="Exclui permanentemente esta solicitação de cirurgia (use para solicitações duplicadas). Se houver autorizações ou agendamentos vinculados, remova-os primeiro. Os itens de OPME vinculados também são removidos junto; os documentos/anexos não são excluídos."
                buttonLabel="Excluir solicitação"
                onDelete={async () => {
                  if (!cirurgiaId) return
                  await api.cirurgias.remove(cirurgiaId)
                  await refresh()
                  setError(null)
                  setPendingRemove(null)
                  onClose()
                }}
              />
            ) : null}
          </div>
        )}
      </Modal>

      <Modal
        open={pendingRemove !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingRemove(null)
            setRemoveError(null)
          }
        }}
        title={pendingRemove?.title ?? 'Remover vínculo'}
      >
        {pendingRemove ? (
          <div className="flex flex-col gap-4">
            {removeError ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{removeError}</p> : null}
            <p className="text-sm text-muted-foreground">{pendingRemove.message}</p>
            <div className="flex gap-2">
              <Button variant="outline" className="h-10 flex-1" disabled={removeBusy} onClick={() => setPendingRemove(null)}>
                Cancelar
              </Button>
              <Button variant="destructive" className="h-10 flex-1" disabled={removeBusy} onClick={() => void confirmRemove()}>
                {removeBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
                {removeBusy ? 'Removendo…' : 'Remover'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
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

function Info({ label, value }: { label: string; value?: string | null }) {
  const texto = value && String(value).trim() ? String(value) : '—'
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{texto}</dd>
    </div>
  )
}
