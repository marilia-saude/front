import * as XLSX from 'xlsx'
import type {
  RelatorioAutorizacaoItem,
  RelatorioCirurgia,
  RelatorioDados,
  RelatorioFinanceiroItem,
} from './types'

export const NAO_INFORMADO = 'Não informado'

export const SOLICITACAO_LABELS: Record<string, string> = {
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

export const RELATORIO_TIPO_LABEL: Record<string, string> = {
  cirurgias: 'Cirurgias',
  financeiro: 'Financeiro',
  autorizacoes: 'Autorizações',
  geral: 'Geral',
}

export function escapeHtml(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Retorna o texto escapado ou "Não informado" quando vazio. */
export function txt(value: unknown): string {
  if (value === null || value === undefined) return NAO_INFORMADO
  const text = String(value).trim()
  if (!text || text === '—') return NAO_INFORMADO
  return escapeHtml(text)
}

export function fmtDateBR(value: string | null | undefined): string {
  if (!value) return ''
  const raw = value.slice(0, 10)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR')
}

export function fmtDateTimeBR(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.toLocaleDateString('pt-BR')} ${date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
}

export function fmtMoney(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Data/hora por extenso no formato brasileiro (para cabeçalhos). */
export function fmtGeradoEm(iso: string | null | undefined): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

function labelSolicitacao(value: string | null | undefined): string {
  if (!value) return NAO_INFORMADO
  return escapeHtml(SOLICITACAO_LABELS[value] ?? value)
}

export function descricaoPeriodo(filtros: RelatorioDados['filtros'] | Record<string, unknown>): string {
  const inicio = typeof filtros['dataInicio'] === 'string' ? (filtros['dataInicio'] as string) : null
  const fim = typeof filtros['dataFim'] === 'string' ? (filtros['dataFim'] as string) : null
  if (inicio && fim) return `${fmtDateBR(inicio)} a ${fmtDateBR(fim)}`
  if (inicio) return `A partir de ${fmtDateBR(inicio)}`
  if (fim) return `Até ${fmtDateBR(fim)}`
  return 'Período completo'
}

function tituloDocumento(dados: RelatorioDados): string {
  if (dados.filtros.medicoNome) return 'RELATÓRIO DE CIRURGIAS'
  return 'RELATÓRIO DE CIRURGIAS'
}

const BASE_CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; color: #111827; background: #ffffff; }
  body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.35; }
  h1, h2, h3, p, dl, dd, dt, ul, li, table { margin: 0; padding: 0; }
  ul { list-style: none; }
  .doc-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; border-bottom: 2.5px solid #1f4f4a; padding-bottom: 8px; margin-bottom: 12px; }
  .brand { font-size: 9pt; letter-spacing: 0.14em; text-transform: uppercase; color: #1f4f4a; font-weight: 700; }
  .doc-title { font-size: 17pt; line-height: 1.15; margin-top: 2px; color: #111827; }
  .doc-sub { font-size: 9.5pt; color: #374151; margin-top: 4px; }
  .doc-meta { text-align: right; font-size: 8.5pt; color: #374151; white-space: nowrap; }
  .resumo { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0 12px; }
  .resumo div { border: 1px solid #d1d5db; border-radius: 4px; padding: 5px 7px; }
  .resumo span { display: block; font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.04em; color: #4b5563; }
  .resumo strong { font-size: 10.5pt; color: #111827; }
  .bloco { border: 1px solid #9ca3af; border-radius: 4px; padding: 8px 9px; margin-bottom: 10px; page-break-inside: avoid; break-inside: avoid; }
  .bloco-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 4px; margin-bottom: 6px; }
  .bloco-num { font-size: 10.5pt; font-weight: 700; color: #1f4f4a; }
  .bloco-titulo { font-size: 10.5pt; font-weight: 700; color: #111827; }
  .tag { display: inline-block; border: 1px solid #9ca3af; border-radius: 999px; padding: 0 6px; font-size: 7.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: 0.03em; color: #374151; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px 10px; }
  .campo { min-width: 0; }
  .campo.largo { grid-column: span 2; }
  .campo.total { grid-column: 1 / -1; }
  .campo dt { font-size: 7pt; text-transform: uppercase; letter-spacing: 0.04em; color: #6b7280; font-weight: 600; }
  .campo dd { font-size: 9pt; color: #111827; overflow-wrap: anywhere; word-break: break-word; }
  .subsecao { margin-top: 6px; border-top: 1px dashed #d1d5db; padding-top: 5px; }
  .subsecao h3 { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.05em; color: #1f4f4a; margin-bottom: 3px; }
  .subsecao li { font-size: 8.5pt; margin-bottom: 2px; overflow-wrap: anywhere; }
  .doc-footer { margin-top: 10px; border-top: 1px solid #d1d5db; padding-top: 5px; font-size: 7.5pt; color: #6b7280; display: flex; justify-content: space-between; gap: 8px; }
  .page-break { page-break-before: always; break-before: page; }
  .vazio { border: 1px dashed #9ca3af; border-radius: 4px; padding: 18px; text-align: center; color: #4b5563; font-size: 10pt; }
  .tabela-wrap { width: 100%; }
  table.dados { width: 100%; border-collapse: collapse; table-layout: fixed; }
  table.dados thead { display: table-header-group; }
  table.dados tr { page-break-inside: avoid; break-inside: avoid; }
  table.dados th, table.dados td { border: 1px solid #9ca3af; padding: 3px 4px; font-size: 7.6pt; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; white-space: normal; }
  table.dados th { background: #e5e7eb; text-transform: uppercase; letter-spacing: 0.03em; font-size: 7pt; color: #1f2937; }
  table.dados tbody tr:nth-child(even) td { background: #f9fafb; }
  .secao-titulo { font-size: 11pt; color: #1f4f4a; margin: 10px 0 5px; padding-bottom: 3px; border-bottom: 1.5px solid #1f4f4a; }
  .secao-titulo:first-of-type { margin-top: 2px; }
  .num { text-align: right; white-space: nowrap; }
  .center { text-align: center; }
`

function docHeaderHtml(dados: RelatorioDados, titulo: string, subtitulo?: string): string {
  const partes: string[] = []
  if (dados.filtros.medicoNome) {
    const primeira = dados.cirurgias?.[0]
    const crm = primeira?.medicoCrm ? ` · CRM ${escapeHtml(primeira.medicoCrm)}` : ''
    partes.push(`Médico: ${escapeHtml(dados.filtros.medicoNome)}${crm}`)
  }
  if (dados.filtros.pacienteNome) partes.push(`Paciente: ${escapeHtml(dados.filtros.pacienteNome)}`)
  partes.push(`Período: ${escapeHtml(descricaoPeriodo(dados.filtros as unknown as Record<string, unknown>))}`)
  return `
    <header class="doc-header">
      <div>
        <div class="brand">MM Secretariado Médico</div>
        <h1 class="doc-title">${escapeHtml(titulo)}</h1>
        ${subtitulo ? `<p class="doc-sub">${escapeHtml(subtitulo)}</p>` : ''}
        <p class="doc-sub">${partes.join(' · ')}</p>
      </div>
      <div class="doc-meta">
        <div>Gerado em</div>
        <div><strong>${escapeHtml(fmtGeradoEm(dados.geradoEm))}</strong></div>
      </div>
    </header>`
}

function docFooterHtml(): string {
  return `
    <footer class="doc-footer">
      <span>MM Secretariado Médico · Relatório gerado pela plataforma</span>
      <span>Documento sem identificadores técnicos internos</span>
    </footer>`
}

function wrapDocument(titulo: string, cssPage: string, body: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(titulo)}</title>
<style>
@page { ${cssPage} }
${BASE_CSS}
</style>
</head>
<body>
${body}
</body>
</html>`
}

function resumoCirurgiasHtml(dados: RelatorioDados): string {
  const lista = dados.cirurgias ?? []
  const opme = lista.filter((c) => c.temOpme).length
  const cards: Array<[string, string]> = [
    ['Cirurgias', String(dados.resumo.totalCirurgias)],
    ['Com OPME', String(opme)],
    ['Realizadas', String(lista.filter((c) => c.solicitacao === 'realizada' || c.solicitacao === 'faturada').length)],
    ['Pendentes', String(lista.filter((c) => c.solicitacao === 'pendente' || c.solicitacao === 'em_analise').length)],
  ]
  return `<div class="resumo">${cards
    .map(([label, valor]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(valor)}</strong></div>`)
    .join('')}</div>`
}

function campoHtml(label: string, valor: unknown, classe = ''): string {
  return `<div class="campo ${classe}"><dt>${escapeHtml(label)}</dt><dd>${txt(valor)}</dd></div>`
}

function blocoCirurgiaHtml(c: RelatorioCirurgia): string {
  const statusLabel = SOLICITACAO_LABELS[c.solicitacao] ?? c.solicitacao
  const autorizacoes = c.autorizacoes.length
    ? `<div class="subsecao"><h3>Autorizações</h3><ul>${c.autorizacoes
        .map(
          (a) =>
            `<li>${txt(a.convenio)} · Guia: ${txt(a.guia)} · Status: ${txt(a.status)} · Validade: ${txt(fmtDateBR(a.validade))}${
              a.observacoes ? ` · Obs.: ${txt(a.observacoes)}` : ''
            }</li>`,
        )
        .join('')}</ul></div>`
    : ''
  const agendamentos = c.agendamentos.length
    ? `<div class="subsecao"><h3>Agendamentos</h3><ul>${c.agendamentos
        .map(
          (a) =>
            `<li>${txt(fmtDateTimeBR(a.data))} · Local: ${txt(a.sala)} · Status: ${txt(a.status)}${
              a.observacoes ? ` · Obs.: ${txt(a.observacoes)}` : ''
            }</li>`,
        )
        .join('')}</ul></div>`
    : ''
  const opmeItens = c.opmeItens.length
    ? `<div class="subsecao"><h3>Itens de OPME</h3><ul>${c.opmeItens
        .map((o) => `<li>${txt(o.item)} · Qtd.: ${txt(o.quantidade)} · Status: ${txt(o.status)} · Fornecedor: ${txt(o.fornecedor)}</li>`)
        .join('')}</ul></div>`
    : ''
  return `
    <article class="bloco">
      <div class="bloco-head">
        <div>
          <span class="bloco-num">CIRURGIA ${String(c.numero).padStart(2, '0')}</span>
          <span class="bloco-titulo"> — ${txt(c.procedimento)}</span>
        </div>
        <div>
          <span class="tag">${escapeHtml(statusLabel)}</span>
          <span class="tag">${escapeHtml(c.tipo === 'urgencia' ? 'Urgência' : 'Eletiva')}</span>
          <span class="tag">OPME: ${c.temOpme ? 'Sim' : 'Não'}</span>
        </div>
      </div>
      <dl class="grid">
        ${campoHtml('Paciente', c.pacienteNome)}
        ${campoHtml('CPF', c.pacienteCpf)}
        ${campoHtml('Carteirinha', c.pacienteCarteirinha)}
        ${campoHtml('Convênio', c.pacienteConvenio)}
        ${campoHtml('Nascimento', fmtDateBR(c.pacienteDataNascimento))}
        ${campoHtml('Telefone', c.pacienteTelefone)}
        ${campoHtml('Médico', c.medicoNome)}
        ${campoHtml('CRM', c.medicoCrm)}
        ${campoHtml('Especialidade', c.medicoEspecialidade)}
        ${campoHtml('Hospital', c.hospital, 'largo')}
        ${campoHtml('Data prevista', fmtDateBR(c.dataPrevista))}
        ${campoHtml('Data de realização', fmtDateBR(c.dataRealizacao))}
        ${campoHtml('Status da solicitação', statusLabel)}
        ${campoHtml('Etapa', c.etapa)}
        ${campoHtml('Cobrança', c.cobranca)}
        ${campoHtml('Guia / Protocolo', c.guia)}
        ${campoHtml('Validade da autorização', fmtDateBR(c.validadeAut))}
        ${campoHtml('Envio', c.envio)}
        ${c.repasse ? campoHtml('Repasse', c.repasse) : ''}
        ${campoHtml('OPME', c.temOpme ? 'Sim' : 'Não')}
        ${campoHtml('Motivo (negada/cancelada)', c.motivo)}
        ${campoHtml('Observações', c.observacoes, 'largo')}
      </dl>
      ${autorizacoes}
      ${agendamentos}
      ${opmeItens}
    </article>`
}

/** Relatório de cirurgias em blocos (A4 retrato) — formato usado para PDF geral/individual. */
export function buildRelatorioCirurgiasHtml(
  dados: RelatorioDados,
  options: { individual?: boolean } = {},
): string {
  const lista = dados.cirurgias ?? []
  const titulo = options.individual ? 'RELATÓRIO INDIVIDUAL DE CIRURGIA' : tituloDocumento(dados)
  const subtitulo = options.individual ? 'Ficha completa da cirurgia' : undefined
  const header = docHeaderHtml(dados, titulo, subtitulo)
  const corpo = lista.length
    ? `${resumoCirurgiasHtml(dados)}${lista.map(blocoCirurgiaHtml).join('')}`
    : `<div class="vazio">Nenhuma cirurgia encontrada para os filtros informados.</div>`
  return wrapDocument(titulo, 'size: A4 portrait; margin: 10mm 10mm 12mm 10mm;', `${header}${corpo}${docFooterHtml()}`)
}

function tableHtml(colunas: Array<{ titulo: string; largura?: string; classe?: string }>, linhas: string[][]): string {
  if (linhas.length === 0) return `<div class="vazio">Nenhum registro encontrado nesta seção.</div>`
  const head = colunas
    .map((c) => `<th scope="col"${c.largura ? ` style="width:${c.largura}"` : ''}${c.classe ? ` class="${c.classe}"` : ''}>${escapeHtml(c.titulo)}</th>`)
    .join('')
  const body = linhas
    .map((linha) => `<tr>${linha.map((celula, i) => `<td${colunas[i]?.classe ? ` class="${colunas[i].classe}"` : ''}>${celula}</td>`).join('')}</tr>`)
    .join('')
  return `<div class="tabela-wrap"><table class="dados"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`
}

function tabelaCirurgiasHtml(lista: RelatorioCirurgia[]): string {
  return tableHtml(
    [
      { titulo: '#', largura: '4%', classe: 'center' },
      { titulo: 'Paciente', largura: '13%' },
      { titulo: 'Convênio', largura: '9%' },
      { titulo: 'Procedimento', largura: '15%' },
      { titulo: 'Hospital', largura: '10%' },
      { titulo: 'Médico', largura: '11%' },
      { titulo: 'CRM', largura: '7%' },
      { titulo: 'Tipo', largura: '6%' },
      { titulo: 'Data prevista', largura: '7%' },
      { titulo: 'Status', largura: '8%' },
      { titulo: 'Cobrança', largura: '6%' },
      { titulo: 'OPME', largura: '4%', classe: 'center' },
    ],
    lista.map((c) => [
      String(c.numero),
      txt(c.pacienteNome),
      txt(c.pacienteConvenio),
      txt(c.procedimento),
      txt(c.hospital),
      txt(c.medicoNome),
      txt(c.medicoCrm),
      escapeHtml(c.tipo === 'urgencia' ? 'Urgência' : 'Eletiva'),
      txt(fmtDateBR(c.dataPrevista)),
      labelSolicitacao(c.solicitacao),
      txt(c.cobranca),
      c.temOpme ? 'Sim' : 'Não',
    ]),
  )
}

function tabelaFinanceiroHtml(lista: RelatorioFinanceiroItem[]): string {
  return tableHtml(
    [
      { titulo: 'Data', largura: '8%' },
      { titulo: 'Descrição', largura: '17%' },
      { titulo: 'Paciente', largura: '13%' },
      { titulo: 'Médico', largura: '12%' },
      { titulo: 'Procedimento', largura: '13%' },
      { titulo: 'Tipo', largura: '7%' },
      { titulo: 'Valor', largura: '9%', classe: 'num' },
      { titulo: 'Status', largura: '8%' },
      { titulo: 'Categoria', largura: '10%' },
    ],
    lista.map((l) => [
      txt(fmtDateBR(l.data)),
      txt(l.descricao),
      txt(l.pacienteNome),
      txt(l.medicoNome),
      txt(l.procedimento),
      escapeHtml(l.tipo === 'receita' ? 'Receita' : 'Despesa'),
      escapeHtml(fmtMoney(l.valor)),
      txt(l.status),
      txt(l.categoria),
    ]),
  )
}

function tabelaAutorizacoesHtml(lista: RelatorioAutorizacaoItem[]): string {
  return tableHtml(
    [
      { titulo: 'Data', largura: '9%' },
      { titulo: 'Paciente', largura: '16%' },
      { titulo: 'Médico', largura: '13%' },
      { titulo: 'Procedimento', largura: '17%' },
      { titulo: 'Convênio', largura: '12%' },
      { titulo: 'Guia', largura: '9%' },
      { titulo: 'Validade', largura: '9%' },
      { titulo: 'Status', largura: '8%' },
      { titulo: 'Observações', largura: '7%' },
    ],
    lista.map((a) => [
      txt(fmtDateBR(a.dataSolicitacao)),
      txt(a.pacienteNome),
      txt(a.medicoNome),
      txt(a.procedimento),
      txt(a.convenio),
      txt(a.guia),
      txt(fmtDateBR(a.validade)),
      txt(a.status),
      txt(a.observacoes),
    ]),
  )
}

function resumoGeralHtml(dados: RelatorioDados): string {
  const r = dados.resumo
  const cards: Array<[string, string]> = [
    ['Cirurgias', String(r.totalCirurgias)],
    ['Com OPME', String(r.totalOpme)],
  ]
  if (r.receitas !== undefined) {
    cards.push(
      ['Receitas', fmtMoney(r.receitas)],
      ['Despesas', fmtMoney(r.despesas)],
      ['Saldo', fmtMoney(r.saldo)],
      ['Pendente', fmtMoney(r.pendente)],
    )
  }
  cards.push(
    ['Autorizações', String(r.totalAutorizacoes)],
    ['Aut. pendentes', String(r.autorizacoesPendentes)],
  )
  return `<div class="resumo">${cards
    .map(([label, valor]) => `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(valor)}</strong></div>`)
    .join('')}</div>`
}

/** Relatórios tabulares (financeiro, autorizações e geral) em A4 paisagem. */
export function buildRelatorioTabularHtml(dados: RelatorioDados): string {
  const titulo = dados.titulo.toUpperCase()
  const header = docHeaderHtml(dados, titulo)
  const secoes: string[] = [resumoGeralHtml(dados)]
  if (dados.cirurgias) {
    secoes.push(`<h2 class="secao-titulo">Cirurgias (${dados.cirurgias.length})</h2>${tabelaCirurgiasHtml(dados.cirurgias)}`)
  }
  if (dados.financeiro) {
    secoes.push(`<h2 class="secao-titulo">Financeiro (${dados.financeiro.length})</h2>${tabelaFinanceiroHtml(dados.financeiro)}`)
  }
  if (dados.autorizacoes) {
    secoes.push(`<h2 class="secao-titulo">Autorizações (${dados.autorizacoes.length})</h2>${tabelaAutorizacoesHtml(dados.autorizacoes)}`)
  }
  return wrapDocument(titulo, 'size: A4 landscape; margin: 8mm 8mm 10mm 8mm;', `${header}${secoes.join('')}${docFooterHtml()}`)
}

/** Escolhe o layout de PDF conforme o tipo do relatório. */
export function buildRelatorioHtml(dados: RelatorioDados): string {
  if (dados.tipo === 'cirurgias') return buildRelatorioCirurgiasHtml(dados)
  return buildRelatorioTabularHtml(dados)
}

const CIRURGIA_HEADERS: Array<[string, (c: RelatorioCirurgia) => string | number | boolean]> = [
  ['Nº', (c) => c.numero],
  ['Paciente', (c) => c.pacienteNome],
  ['CPF', (c) => txtPlano(c.pacienteCpf)],
  ['Carteirinha', (c) => txtPlano(c.pacienteCarteirinha)],
  ['Convênio', (c) => txtPlano(c.pacienteConvenio)],
  ['Nascimento', (c) => fmtDateBR(c.pacienteDataNascimento) || NAO_INFORMADO],
  ['Telefone', (c) => txtPlano(c.pacienteTelefone)],
  ['Médico', (c) => c.medicoNome],
  ['CRM', (c) => c.medicoCrm],
  ['Especialidade', (c) => c.medicoEspecialidade],
  ['Procedimento', (c) => c.procedimento],
  ['Hospital', (c) => txtPlano(c.hospital)],
  ['Tipo', (c) => (c.tipo === 'urgencia' ? 'Urgência' : 'Eletiva')],
  ['Data prevista', (c) => fmtDateBR(c.dataPrevista) || NAO_INFORMADO],
  ['Data de realização', (c) => fmtDateBR(c.dataRealizacao) || NAO_INFORMADO],
  ['Status', (c) => SOLICITACAO_LABELS[c.solicitacao] ?? c.solicitacao],
  ['Etapa', (c) => c.etapa],
  ['Cobrança', (c) => c.cobranca],
  ['Guia', (c) => txtPlano(c.guia)],
  ['Validade da autorização', (c) => fmtDateBR(c.validadeAut) || NAO_INFORMADO],
  ['Envio', (c) => txtPlano(c.envio)],
  ['Repasse', (c) => txtPlano(c.repasse)],
  ['OPME', (c) => (c.temOpme ? 'Sim' : 'Não')],
  ['Motivo', (c) => txtPlano(c.motivo)],
  ['Observações', (c) => txtPlano(c.observacoes)],
]

function txtPlano(value: unknown): string {
  if (value === null || value === undefined) return NAO_INFORMADO
  const text = String(value).trim()
  if (!text || text === '—') return NAO_INFORMADO
  return text
}

/** Planilha (Excel) com os dados do relatório. Sem IDs técnicos. */
export function buildRelatorioWorkbook(dados: RelatorioDados): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const r = dados.resumo
  const resumoRows: Array<Record<string, unknown>> = [
    { Indicador: 'Tipo', Valor: RELATORIO_TIPO_LABEL[dados.tipo] ?? dados.tipo },
    { Indicador: 'Gerado em', Valor: fmtGeradoEm(dados.geradoEm) },
    { Indicador: 'Período', Valor: descricaoPeriodo(dados.filtros as unknown as Record<string, unknown>) },
    { Indicador: 'Médico', Valor: dados.filtros.medicoNome ?? 'Todos' },
    { Indicador: 'Paciente', Valor: dados.filtros.pacienteNome ?? 'Todos' },
    { Indicador: 'Total de cirurgias', Valor: r.totalCirurgias },
    { Indicador: 'Cirurgias com OPME', Valor: r.totalOpme },
  ]
  if (r.receitas !== undefined) {
    resumoRows.push(
      { Indicador: 'Lançamentos financeiros', Valor: r.totalFinanceiro },
      { Indicador: 'Receitas', Valor: r.receitas },
      { Indicador: 'Despesas', Valor: r.despesas },
      { Indicador: 'Saldo', Valor: r.saldo },
      { Indicador: 'Pendente', Valor: r.pendente },
    )
  }
  resumoRows.push(
    { Indicador: 'Total de autorizações', Valor: r.totalAutorizacoes },
    { Indicador: 'Autorizações pendentes', Valor: r.autorizacoesPendentes },
    { Indicador: 'Autorizações aprovadas', Valor: r.autorizacoesAprovadas },
    { Indicador: 'Autorizações negadas', Valor: r.autorizacoesNegadas },
  )
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(resumoRows), 'Resumo')

  if (dados.cirurgias) {
    const temRepasse = dados.cirurgias.some((c) => Boolean(c.repasse))
    const headers = CIRURGIA_HEADERS.filter(([header]) => header !== 'Repasse' || temRepasse)
    const rows = dados.cirurgias.map((c) => {
      const row: Record<string, unknown> = {}
      for (const [header, getter] of headers) row[header] = getter(c)
      row['Itens OPME'] = c.opmeItens.length
        ? c.opmeItens.map((o) => `${o.item} (${o.quantidade}) - ${o.status}`).join('; ')
        : NAO_INFORMADO
      row['Autorizações'] = c.autorizacoes.length
        ? c.autorizacoes
            .map((a) => `${a.convenio} | guia ${txtPlano(a.guia)} | ${a.status} | validade ${fmtDateBR(a.validade) || NAO_INFORMADO}`)
            .join('; ')
        : NAO_INFORMADO
      row['Agendamentos'] = c.agendamentos.length
        ? c.agendamentos.map((a) => `${fmtDateTimeBR(a.data) || NAO_INFORMADO} | ${txtPlano(a.sala)} | ${a.status}`).join('; ')
        : NAO_INFORMADO
      return row
    })
    XLSX.utils.book_append_sheet(
      wb,
      rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([['Nenhuma cirurgia encontrada para os filtros informados.']]),
      'Cirurgias',
    )
  }
  if (dados.financeiro) {
    const rows = dados.financeiro.map((l) => ({
      Data: fmtDateBR(l.data) || NAO_INFORMADO,
      Descrição: l.descricao,
      Paciente: txtPlano(l.pacienteNome),
      Médico: txtPlano(l.medicoNome),
      Procedimento: txtPlano(l.procedimento),
      Tipo: l.tipo === 'receita' ? 'Receita' : 'Despesa',
      Valor: l.valor,
      Status: l.status,
      Categoria: txtPlano(l.categoria),
    }))
    XLSX.utils.book_append_sheet(
      wb,
      rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([['Nenhum lançamento encontrado para os filtros informados.']]),
      'Financeiro',
    )
  }
  if (dados.autorizacoes) {
    const rows = dados.autorizacoes.map((a) => ({
      Data: fmtDateBR(a.dataSolicitacao) || NAO_INFORMADO,
      Paciente: a.pacienteNome,
      Médico: a.medicoNome,
      Procedimento: a.procedimento,
      Convênio: a.convenio,
      Guia: txtPlano(a.guia),
      Validade: fmtDateBR(a.validade) || NAO_INFORMADO,
      Status: a.status,
      Observações: txtPlano(a.observacoes),
    }))
    XLSX.utils.book_append_sheet(
      wb,
      rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([['Nenhuma autorização encontrada para os filtros informados.']]),
      'Autorizacoes',
    )
  }
  return wb
}

export function exportarRelatorioExcel(dados: RelatorioDados, arquivo?: string): string {
  const nome =
    arquivo ??
    `relatorio-${dados.tipo}-${dados.geradoEm.slice(0, 10)}${dados.filtros.medicoNome ? '-medico' : ''}.xlsx`
  XLSX.writeFile(buildRelatorioWorkbook(dados), nome)
  return nome
}

/** Filtra a lista de cirurgias do relatório para refletir os filtros da tela de Solicitações. */
export function filtrarCirurgiasRelatorio(
  lista: RelatorioCirurgia[],
  filtros: { search?: string; solicitacao?: string; hospital?: string; convenio?: string },
): RelatorioCirurgia[] {
  const normalizar = (v: unknown) =>
    String(v ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  const search = normalizar(filtros.search)
  const hospital = normalizar(filtros.hospital)
  const convenio = normalizar(filtros.convenio)
  return lista
    .filter((c) => {
      if (filtros.solicitacao && c.solicitacao !== filtros.solicitacao) return false
      if (hospital && normalizar(c.hospital) !== hospital) return false
      if (convenio && !normalizar(c.pacienteConvenio).includes(convenio)) return false
      if (search) {
        const alvo = normalizar(
          [c.pacienteNome, c.procedimento, c.pacienteConvenio, c.hospital, c.medicoNome].join(' '),
        )
        if (!alvo.includes(search)) return false
      }
      return true
    })
    .map((c, index) => ({ ...c, numero: index + 1 }))
}

/** Filtra a lista de cirurgias realizadas (pós-operatório) para o PDF da tela. */
export function filtrarRealizadasRelatorio(
  lista: RelatorioCirurgia[],
  filtros: { search?: string; hospital?: string; convenio?: string; cobranca?: string; alertas?: string },
): RelatorioCirurgia[] {
  const normalizar = (v: unknown) =>
    String(v ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  const search = normalizar(filtros.search)
  const hospital = normalizar(filtros.hospital)
  const convenio = normalizar(filtros.convenio)
  const base = lista
    .filter((c) => c.solicitacao === 'realizada' || c.solicitacao === 'faturada')
    .filter((c) => {
      if (filtros.cobranca && c.cobranca !== filtros.cobranca) return false
      if (hospital && normalizar(c.hospital) !== hospital) return false
      if (convenio && !normalizar(c.pacienteConvenio).includes(convenio)) return false
      if (search) {
        const alvo = normalizar(
          [c.pacienteNome, c.procedimento, c.pacienteConvenio, c.hospital, c.medicoNome].join(' '),
        )
        if (!alvo.includes(search)) return false
      }
      if (filtros.alertas === '1') {
        if (c.cobranca === 'paga') return false
        const ref = c.dataRealizacao ? new Date(c.dataRealizacao).getTime() : NaN
        const limite = Date.now() - 120 * 86_400_000
        if (Number.isNaN(ref) || ref >= limite) return false
      }
      return true
    })
  return base.map((c, index) => ({ ...c, numero: index + 1 }))
}
