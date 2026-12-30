import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, FileDown, FileText, Loader2, Save, Search, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { api } from '@/lib/api'
import { printHtml } from '@/lib/print'
import {
  SOLICITACAO_LABELS,
  RELATORIO_TIPO_LABEL,
  buildRelatorioCirurgiasHtml,
  buildRelatorioHtml,
  descricaoPeriodo,
  exportarRelatorioExcel,
  fmtDateBR,
  fmtDateTimeBR,
  fmtMoney,
} from '@/lib/reports'
import type { RelatorioDados, RelatorioSalvo, RelatorioTipo } from '@/lib/types'
import { useAuth } from '@/stores/auth'

const TIPOS: RelatorioTipo[] = ['geral', 'cirurgias', 'financeiro', 'autorizacoes']

function statusSolicitacaoLabel(value: string): string {
  return SOLICITACAO_LABELS[value] ?? value
}

export function RelatoriosPage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'
  const isAdmin = type === 'admin'
  const tiposDisponiveis = useMemo(() => (isAdmin ? TIPOS : TIPOS.filter((t) => t !== 'financeiro')), [isAdmin])

  const [tipo, setTipo] = useState<RelatorioTipo>('geral')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [medicoId, setMedicoId] = useState('')
  const [pacienteId, setPacienteId] = useState('')
  const [dados, setDados] = useState<RelatorioDados | null>(null)
  const [previewName, setPreviewName] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)
  const [genError, setGenError] = useState<string | null>(null)
  const [exportando, setExportando] = useState<'pdf' | 'excel' | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)

  // Busca de relatórios salvos
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [filtroDataInicio, setFiltroDataInicio] = useState('')
  const [filtroDataFim, setFiltroDataFim] = useState('')
  const [filtroMedicoId, setFiltroMedicoId] = useState('')
  const [filtroPacienteId, setFiltroPacienteId] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [openingId, setOpeningId] = useState<string | null>(null)
  const [removing, setRemoving] = useState<RelatorioSalvo | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)
  const [removeError, setRemoveError] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    if (!isAdmin && tipo === 'financeiro') setTipo('geral')
  }, [isAdmin, tipo])

  const resumo = useQuery({
    queryKey: ['financeiro', 'resumo'],
    queryFn: () => api.financeiro.resumo(),
    enabled: isAdmin,
  })
  const pipeline = useQuery({ queryKey: ['cirurgias', 'pipeline'], queryFn: () => api.cirurgias.pipeline() })
  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list() })
  const pacientes = useQuery({ queryKey: ['pacientes', 'todos'], queryFn: () => api.pacientes.list() })
  const salvos = useQuery({
    queryKey: ['relatorios', debounced, filtroDataInicio, filtroDataFim, filtroMedicoId, filtroPacienteId, filtroTipo],
    queryFn: () =>
      api.relatorios.list({
        search: debounced || undefined,
        dataInicio: filtroDataInicio || undefined,
        dataFim: filtroDataFim || undefined,
        medicoId: filtroMedicoId || undefined,
        pacienteId: filtroPacienteId || undefined,
        tipo: filtroTipo || undefined,
      }),
  })

  const listaSalvos = salvos.data ?? []
  const filtrandoSalvos = Boolean(
    debounced || filtroDataInicio || filtroDataFim || filtroMedicoId || filtroPacienteId || filtroTipo,
  )

  async function gerar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setGenError(null)
    if (dataInicio && dataFim && dataFim < dataInicio) {
      setGenError('A data inicial deve ser anterior ou igual à data final.')
      return
    }
    setGerando(true)
    try {
      const resultado = await api.relatorios.gerar({
        tipo,
        dataInicio: dataInicio || null,
        dataFim: dataFim || null,
        medicoId: medicoId || null,
        pacienteId: pacienteId || null,
      })
      setDados(resultado)
      setPreviewName(null)
    } catch (cause) {
      setGenError(cause instanceof Error ? cause.message : 'Não foi possível gerar o relatório.')
    } finally {
      setGerando(false)
    }
  }

  async function abrirSalvo(relatorio: RelatorioSalvo) {
    setGenError(null)
    setOpeningId(relatorio.id)
    try {
      const completo = await api.relatorios.get(relatorio.id)
      if (!completo.dados) {
        throw new Error('Este relatório salvo não possui dados para visualização.')
      }
      setDados(completo.dados)
      setPreviewName(completo.nome)
    } catch (cause) {
      setGenError(cause instanceof Error ? cause.message : 'Não foi possível abrir o relatório.')
    } finally {
      setOpeningId(null)
    }
  }

  async function baixarSalvo(relatorio: RelatorioSalvo, formato: 'pdf' | 'excel') {
    setGenError(null)
    setOpeningId(relatorio.id)
    try {
      const completo = await api.relatorios.get(relatorio.id)
      if (!completo.dados) {
        throw new Error('Este relatório salvo não possui dados para exportação.')
      }
      if (formato === 'pdf') {
        printHtml(
          completo.dados.tipo === 'cirurgias'
            ? buildRelatorioCirurgiasHtml(completo.dados)
            : buildRelatorioHtml(completo.dados),
        )
      } else {
        exportarRelatorioExcel(
          completo.dados,
          `relatorio-${relatorio.tipo}-${relatorio.nome.replace(/[^\w-]+/g, '-').toLowerCase()}.xlsx`,
        )
      }
    } catch (cause) {
      setGenError(cause instanceof Error ? cause.message : 'Não foi possível exportar o relatório.')
    } finally {
      setOpeningId(null)
    }
  }

  function exportarPreview(formato: 'pdf' | 'excel') {
    if (!dados) return
    setGenError(null)
    setExportando(formato)
    try {
      if (formato === 'pdf') {
        printHtml(dados.tipo === 'cirurgias' ? buildRelatorioCirurgiasHtml(dados) : buildRelatorioHtml(dados))
      } else {
        exportarRelatorioExcel(dados)
      }
    } catch (cause) {
      setGenError(cause instanceof Error ? cause.message : 'Não foi possível exportar o relatório.')
    } finally {
      setExportando(null)
    }
  }

  async function confirmarExclusao() {
    if (!removing) return
    setRemoveError(null)
    setRemoveBusy(true)
    try {
      await api.relatorios.remove(removing.id)
      setRemoving(null)
      await queryClient.invalidateQueries({ queryKey: ['relatorios'] })
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : 'Não foi possível excluir o relatório.')
    } finally {
      setRemoveBusy(false)
    }
  }

  const filtrosSalvosAtivos = filtrandoSalvos
  const medicosOptions = medicos.data ?? []
  const pacientesOptions = pacientes.data ?? []

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Indicadores, geração de relatórios, visualização na plataforma e exportação."
      />

      <div className="flex flex-col gap-6">
        <div className={`grid gap-6 ${isAdmin ? 'lg:grid-cols-2' : ''}`}>
          {isAdmin ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-primary">Resumo financeiro</CardTitle>
                <CardDescription>Honorários e repasses (dados da API).</CardDescription>
              </CardHeader>
              <CardContent>
                {resumo.isLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando…</p>
                ) : (
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <dt className="text-muted-foreground">Receitas pagas</dt>
                      <dd className="font-heading text-xl font-semibold text-primary">
                        {fmtMoney(resumo.data?.receitasPagas ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Despesas pagas</dt>
                      <dd className="font-heading text-xl font-semibold text-primary">
                        {fmtMoney(resumo.data?.despesasPagas ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Saldo</dt>
                      <dd className="font-heading text-xl font-semibold text-primary">
                        {fmtMoney(resumo.data?.saldo ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Pendente</dt>
                      <dd className="font-heading text-xl font-semibold text-primary">
                        {fmtMoney(resumo.data?.pendente ?? 0)}
                      </dd>
                    </div>
                  </dl>
                )}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-primary">Fluxo cirúrgico</CardTitle>
              <CardDescription>Totais por etapa (dados da API).</CardDescription>
            </CardHeader>
            <CardContent>
              {pipeline.isLoading ? (
                <p className="text-sm text-muted-foreground">Carregando…</p>
              ) : (
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  {(pipeline.data?.etapas ?? []).map((etapa) => (
                    <div key={etapa}>
                      <dt className="text-muted-foreground">{etapa}</dt>
                      <dd className="font-heading text-xl font-semibold text-primary">
                        {pipeline.data?.totais[etapa] ?? 0}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </CardContent>
          </Card>
        </div>

        {genError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {genError}
          </p>
        ) : null}

        {/* Geração de relatório */}
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-4 py-4">
            <CardTitle className="text-base text-primary">Gerar relatório</CardTitle>
            <CardDescription>
              Escolha o tipo e os filtros. O relatório é exibido na plataforma e pode ser exportado em PDF/Excel ou salvo.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(event) => void gerar(event)} className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rel-tipo">Tipo de relatório</Label>
              <select
                id="rel-tipo"
                value={tipo}
                onChange={(event) => setTipo(event.target.value as RelatorioTipo)}
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              >
                {tiposDisponiveis.map((t) => (
                  <option key={t} value={t}>
                    {RELATORIO_TIPO_LABEL[t] ?? t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rel-inicio">Data inicial</Label>
              <Input
                id="rel-inicio"
                type="date"
                value={dataInicio}
                onChange={(event) => setDataInicio(event.target.value)}
                className="h-10 bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rel-fim">Data final</Label>
              <Input
                id="rel-fim"
                type="date"
                value={dataFim}
                onChange={(event) => setDataFim(event.target.value)}
                className="h-10 bg-card"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rel-medico">Médico</Label>
              <select
                id="rel-medico"
                value={medicoId}
                onChange={(event) => setMedicoId(event.target.value)}
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              >
                <option value="">Todos os médicos</option>
                {medicosOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rel-paciente">Paciente</Label>
              <select
                id="rel-paciente"
                value={pacienteId}
                onChange={(event) => setPacienteId(event.target.value)}
                className="h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              >
                <option value="">Todos os pacientes</option>
                {pacientesOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end md:col-span-2 xl:col-span-5">
              <Button type="submit" className="h-10 px-5" disabled={gerando}>
                {gerando ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileText aria-hidden="true" />}
                {gerando ? 'Gerando…' : 'Gerar relatório'}
              </Button>
            </div>
          </form>
        </Card>

        {/* Pré-visualização na plataforma */}
        {dados ? (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-lg font-semibold text-primary">
                    {previewName ?? dados.titulo}
                  </h2>
                  <Badge variant="outline">{RELATORIO_TIPO_LABEL[dados.tipo] ?? dados.tipo}</Badge>
                  {previewName ? <Badge variant="secondary">Relatório salvo</Badge> : null}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Gerado em {fmtDateTimeBR(dados.geradoEm)} · Período: {descricaoPeriodo(dados.filtros)}
                  {dados.filtros.medicoNome ? ` · Médico: ${dados.filtros.medicoNome}` : ''}
                  {dados.filtros.pacienteNome ? ` · Paciente: ${dados.filtros.pacienteNome}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={exportando !== null}
                  onClick={() => exportarPreview('excel')}
                >
                  {exportando === 'excel' ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Download aria-hidden="true" />
                  )}
                  Exportar Excel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={exportando !== null}
                  onClick={() => exportarPreview('pdf')}
                >
                  {exportando === 'pdf' ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <FileDown aria-hidden="true" />
                  )}
                  Exportar PDF
                </Button>
                {canWrite && !previewName ? (
                  <Button size="sm" onClick={() => setSaveOpen(true)}>
                    <Save aria-hidden="true" />
                    Salvar relatório
                  </Button>
                ) : null}
              </div>
            </div>

            <PreviewRelatorio dados={dados} />
          </section>
        ) : (
          <Card className="py-10 text-center text-sm text-muted-foreground">
            Nenhum relatório gerado ainda. Escolha o tipo e os filtros acima e clique em “Gerar relatório”.
          </Card>
        )}

        {/* Relatórios salvos */}
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="font-heading text-lg font-semibold text-primary">Relatórios salvos</h2>
            <p className="text-sm text-muted-foreground">
              Salve relatórios para consultar depois. Busque por nome, descrição, médico, paciente ou período.
            </p>
          </div>
          <Card className="gap-0 py-0">
            <div className="flex flex-col gap-3 border-b p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative lg:w-80">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    aria-label="Buscar relatórios salvos"
                    placeholder="Buscar por nome, médico ou paciente"
                    className="h-9 bg-background pl-9"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
                  <select
                    aria-label="Filtrar por tipo de relatório"
                    className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
                    value={filtroTipo}
                    onChange={(event) => setFiltroTipo(event.target.value)}
                  >
                    <option value="">Todos os tipos</option>
                    {tiposDisponiveis.map((t) => (
                      <option key={t} value={t}>
                        {RELATORIO_TIPO_LABEL[t] ?? t}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filtrar por médico"
                    className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
                    value={filtroMedicoId}
                    onChange={(event) => setFiltroMedicoId(event.target.value)}
                  >
                    <option value="">Todos os médicos</option>
                    {medicosOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filtrar por paciente"
                    className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
                    value={filtroPacienteId}
                    onChange={(event) => setFiltroPacienteId(event.target.value)}
                  >
                    <option value="">Todos os pacientes</option>
                    {pacientesOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="salvos-inicio" className="text-xs text-muted-foreground">
                    Data inicial
                  </Label>
                  <Input
                    id="salvos-inicio"
                    type="date"
                    value={filtroDataInicio}
                    onChange={(event) => setFiltroDataInicio(event.target.value)}
                    className="h-9 w-40 bg-card"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="salvos-fim" className="text-xs text-muted-foreground">
                    Data final
                  </Label>
                  <Input
                    id="salvos-fim"
                    type="date"
                    value={filtroDataFim}
                    onChange={(event) => setFiltroDataFim(event.target.value)}
                    className="h-9 w-40 bg-card"
                  />
                </div>
                {filtrosSalvosAtivos ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearch('')
                      setDebounced('')
                      setFiltroDataInicio('')
                      setFiltroDataFim('')
                      setFiltroMedicoId('')
                      setFiltroPacienteId('')
                      setFiltroTipo('')
                    }}
                  >
                    Limpar filtros
                  </Button>
                ) : null}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    {['Nome', 'Tipo', 'Médico', 'Paciente', 'Período', 'Gerado em', 'Ações'].map((column) => (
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
                  {salvos.isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                        Carregando…
                      </td>
                    </tr>
                  ) : salvos.isError ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-destructive">
                        {salvos.error instanceof Error ? salvos.error.message : 'Não foi possível carregar os relatórios.'}
                      </td>
                    </tr>
                  ) : listaSalvos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {filtrandoSalvos
                          ? 'Nenhum relatório salvo encontrado com os filtros atuais.'
                          : 'Nenhum relatório salvo ainda. Gere um relatório e clique em “Salvar relatório”.'}
                      </td>
                    </tr>
                  ) : (
                    listaSalvos.map((r) => (
                      <tr key={r.id} className="border-t">
                        <td className="px-4 py-3">
                          <p className="font-medium">{r.nome}</p>
                          {r.descricao ? <p className="text-xs text-muted-foreground">{r.descricao}</p> : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge variant="outline">{RELATORIO_TIPO_LABEL[r.tipo] ?? r.tipo}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{r.medicoNome ?? 'Todos'}</td>
                        <td className="whitespace-nowrap px-4 py-3">{r.pacienteNome ?? 'Todos'}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {r.periodoInicio || r.periodoFim
                            ? `${r.periodoInicio ? fmtDateBR(r.periodoInicio) : '…'} a ${
                                r.periodoFim ? fmtDateBR(r.periodoFim) : '…'
                              }`
                            : 'Período completo'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                          {fmtDateTimeBR(r.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={openingId === r.id}
                              onClick={() => void abrirSalvo(r)}
                            >
                              {openingId === r.id ? (
                                <Loader2 className="animate-spin" aria-hidden="true" />
                              ) : (
                                <Eye aria-hidden="true" />
                              )}
                              Visualizar
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Baixar ${r.nome} em Excel`}
                              disabled={openingId === r.id}
                              onClick={() => void baixarSalvo(r, 'excel')}
                            >
                              <Download aria-hidden="true" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Baixar ${r.nome} em PDF`}
                              disabled={openingId === r.id}
                              onClick={() => void baixarSalvo(r, 'pdf')}
                            >
                              <FileDown aria-hidden="true" />
                            </Button>
                            {canWrite ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Excluir ${r.nome}`}
                                onClick={() => {
                                  setRemoveError(null)
                                  setRemoving(r)
                                }}
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
              <span>{listaSalvos.length} relatório(s) salvo(s)</span>
              <span>Dados carregados da API</span>
            </div>
          </Card>
        </section>
      </div>

      <SalvarRelatorioModal
        open={saveOpen}
        onOpenChange={setSaveOpen}
        dados={dados}
        onSaved={async () => {
          setSaveOpen(false)
          await queryClient.invalidateQueries({ queryKey: ['relatorios'] })
        }}
      />

      <Modal
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(null)
            setRemoveError(null)
          }
        }}
        title="Excluir relatório salvo"
      >
        {removing ? (
          <div className="flex flex-col gap-4">
            {removeError ? (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{removeError}</p>
            ) : null}
            <p className="text-sm text-muted-foreground">
              Excluir permanentemente o relatório salvo{' '}
              <strong className="text-foreground">{removing.nome}</strong>? Os dados da plataforma não são afetados.
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-10 flex-1"
                disabled={removeBusy}
                onClick={() => setRemoving(null)}
              >
                Cancelar
              </Button>
              <Button
                variant="destructive"
                className="h-10 flex-1"
                disabled={removeBusy}
                onClick={() => void confirmarExclusao()}
              >
                {removeBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
                {removeBusy ? 'Excluindo…' : 'Excluir relatório'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  )
}

function SalvarRelatorioModal({
  open,
  onOpenChange,
  dados,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dados: RelatorioDados | null
  onSaved: () => Promise<void>
}) {
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function close() {
    setNome('')
    setDescricao('')
    setError(null)
    onOpenChange(false)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dados) return
    setError(null)
    if (nome.trim().length < 2) {
      setError('Informe um nome com pelo menos 2 caracteres.')
      return
    }
    setSaving(true)
    try {
      await api.relatorios.create({
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        tipo: dados.tipo,
        dataInicio: dados.filtros.dataInicio,
        dataFim: dados.filtros.dataFim,
        medicoId: dados.filtros.medicoId,
        pacienteId: dados.filtros.pacienteId,
      })
      close()
      await onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar o relatório.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(abrir) => {
        if (abrir) onOpenChange(true)
        else close()
      }}
      title="Salvar relatório"
    >
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <p className="text-sm text-muted-foreground">
          Uma cópia dos dados atuais será guardada para consulta futura na lista de relatórios salvos.
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="salvar-nome">
            Nome do relatório <span className="text-destructive">*</span>
          </Label>
          <Input
            id="salvar-nome"
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder="Ex.: Cirurgias do Dr. Francisco em dezembro"
            className="h-10 bg-card"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="salvar-descricao">Descrição (opcional)</Label>
          <textarea
            id="salvar-descricao"
            value={descricao}
            onChange={(event) => setDescricao(event.target.value)}
            rows={3}
            placeholder="Observações sobre este relatório"
            className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring"
          />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 text-sm" onClick={close} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className="h-11 flex-1 text-sm" disabled={saving || !dados}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Salvar relatório'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function PreviewRelatorio({ dados }: { dados: RelatorioDados }) {
  const cards = useMemo(() => {
    const r = dados.resumo
    const list: Array<[string, string]> = []
    if (dados.tipo === 'cirurgias' || dados.tipo === 'geral') {
      list.push(['Cirurgias', String(r.totalCirurgias)])
      list.push(['Com OPME', String(r.totalOpme)])
    }
    if ((dados.tipo === 'financeiro' || dados.tipo === 'geral') && r.receitas !== undefined) {
      list.push(['Receitas', fmtMoney(r.receitas)])
      list.push(['Despesas', fmtMoney(r.despesas)])
      list.push(['Saldo', fmtMoney(r.saldo)])
      list.push(['Pendente', fmtMoney(r.pendente)])
    }
    if (dados.tipo === 'autorizacoes' || dados.tipo === 'geral') {
      list.push(['Autorizações', String(r.totalAutorizacoes)])
      list.push(['Aut. pendentes', String(r.autorizacoesPendentes)])
      list.push(['Aut. aprovadas', String(r.autorizacoesAprovadas)])
      list.push(['Aut. negadas', String(r.autorizacoesNegadas)])
    }
    return list
  }, [dados])

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([label, valor]) => (
          <div key={label} className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-1 font-heading text-xl font-semibold text-primary">{valor}</p>
          </div>
        ))}
      </div>

      {dados.cirurgias ? (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-4 py-3">
            <CardTitle className="text-sm text-primary">Cirurgias ({dados.cirurgias.length})</CardTitle>
          </CardHeader>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-muted/90">
                <tr>
                  {['#', 'Paciente', 'Procedimento', 'Médico', 'Data prevista', 'Status', 'OPME'].map((column) => (
                    <th
                      key={column}
                      scope="col"
                      className="whitespace-nowrap px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dados.cirurgias.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Nenhuma cirurgia encontrada para os filtros informados.
                    </td>
                  </tr>
                ) : (
                  dados.cirurgias.map((c) => (
                    <tr key={c.numero} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">{c.numero}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{c.pacienteNome}</td>
                      <td className="px-3 py-2">{c.procedimento}</td>
                      <td className="whitespace-nowrap px-3 py-2">{c.medicoNome}</td>
                      <td className="whitespace-nowrap px-3 py-2">{fmtDateBR(c.dataPrevista) || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">{statusSolicitacaoLabel(c.solicitacao)}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={c.temOpme ? 'secondary' : 'outline'}>{c.temOpme ? 'Sim' : 'Não'}</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {dados.financeiro ? (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-4 py-3">
            <CardTitle className="text-sm text-primary">Financeiro ({dados.financeiro.length})</CardTitle>
          </CardHeader>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-muted/90">
                <tr>
                  {['Data', 'Descrição', 'Paciente', 'Médico', 'Procedimento', 'Tipo', 'Valor', 'Status', 'Categoria'].map(
                    (column, index) => (
                      <th
                        key={column}
                        scope="col"
                        className={`whitespace-nowrap px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground ${
                          index === 6 ? 'text-right' : ''
                        }`}
                      >
                        {column}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {dados.financeiro.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Nenhum lançamento encontrado para os filtros informados.
                    </td>
                  </tr>
                ) : (
                  dados.financeiro.map((l, index) => (
                    <tr key={`${l.descricao}-${l.data ?? ''}-${index}`} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2">{fmtDateBR(l.data) || '—'}</td>
                      <td className="px-3 py-2 font-medium">{l.descricao}</td>
                      <td className="whitespace-nowrap px-3 py-2">{l.pacienteNome ?? '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">{l.medicoNome ?? '—'}</td>
                      <td className="px-3 py-2">{l.procedimento ?? '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={l.tipo === 'receita' ? 'success' : 'destructive'}>
                          {l.tipo === 'receita' ? 'Receita' : 'Despesa'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{fmtMoney(l.valor)}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={l.status === 'pago' ? 'success' : 'muted'}>{l.status}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{l.categoria ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {dados.autorizacoes ? (
        <Card className="gap-0 py-0">
          <CardHeader className="border-b px-4 py-3">
            <CardTitle className="text-sm text-primary">Autorizações ({dados.autorizacoes.length})</CardTitle>
          </CardHeader>
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-muted/90">
                <tr>
                  {['Data', 'Paciente', 'Médico', 'Procedimento', 'Convênio', 'Guia', 'Validade', 'Status', 'Observações'].map(
                    (column) => (
                      <th
                        key={column}
                        scope="col"
                        className="whitespace-nowrap px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                      >
                        {column}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {dados.autorizacoes.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Nenhuma autorização encontrada para os filtros informados.
                    </td>
                  </tr>
                ) : (
                  dados.autorizacoes.map((a, index) => (
                    <tr key={`${a.convenio}-${a.guia ?? ''}-${index}`} className="border-t">
                      <td className="whitespace-nowrap px-3 py-2">{fmtDateBR(a.dataSolicitacao) || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium">{a.pacienteNome}</td>
                      <td className="whitespace-nowrap px-3 py-2">{a.medicoNome}</td>
                      <td className="px-3 py-2">{a.procedimento}</td>
                      <td className="whitespace-nowrap px-3 py-2">{a.convenio}</td>
                      <td className="whitespace-nowrap px-3 py-2">{a.guia ?? '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">{fmtDateBR(a.validade) || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge
                          variant={a.status === 'aprovada' ? 'success' : a.status === 'negada' ? 'destructive' : 'muted'}
                        >
                          {a.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">{a.observacoes ?? '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
