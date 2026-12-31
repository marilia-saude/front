import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ClipboardCheck,
  FileText,
  Loader2,
  Package,
  Plus,
  Save,
  Scissors,
  Stethoscope,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { SOLICITACAO_LABEL } from '@/components/cirurgias/drawer'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SuggestInput, type SuggestOption } from '@/components/ui/suggest-input'
import { abrirArquivoSalvo, api } from '@/lib/api'
import { fileToBase64, formatBytes, validarAnexo } from '@/lib/anexos'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { SOLICITACAO_STATUS, type PacienteSexo, type SolicitacaoStatus } from '@/lib/types'

const CATEGORIAS_ANEXO = [
  'CART. CONVÊNIO',
  'DOCUMENTO DO PACIENTE',
  'EXAMES / LAUDOS DO PACIENTE',
  'GUIA DE AUTORIZAÇÃO',
  'OUTROS DOCUMENTOS',
  'RELATÓRIO MÉDICO',
] as const

type CategoriaAnexo = (typeof CATEGORIAS_ANEXO)[number]

type Lateralidade = '' | 'Direita' | 'Esquerda' | 'Bilateral' | 'Não se aplica'

type FormState = {
  hospital: string
  medicoId: string
  medicoNome: string
  pacienteModo: 'existente' | 'novo'
  pacienteId: string | null
  pacienteBusca: string
  nome: string
  cpf: string
  rne: string
  passaporte: string
  sexo: '' | PacienteSexo
  dataNascimento: string
  convenio: string
  plano: string
  carteirinha: string
  email: string
  telefone: string
  celular: string
  whatsapp: string
  dataPrevista: string
  horaPrevista: string
  duracao: string
  carater: 'eletiva' | 'urgencia'
  bloco: string
  possuiOpme: boolean | null
  tecnica: string
  regiao: string
  observacoesMedico: string
  solicitacao: SolicitacaoStatus
  regime: string
  diarias: string
  procedencia: string
  codigoAtendimento: string
  acomodacao: string
  classificacaoGestacional: string
  idadeGestacional: string
  alergicoLatex: boolean | null
  necessidadesEspeciais: boolean | null
  indicacaoClinica: string
  dataEntrada: string
  vencimentoHospital: string
  vencimentoConvenio: string
  liminar: boolean
  parcial: boolean
}

type ProcRow = { key: string; nome: string; particular: boolean; lateralidade: Lateralidade; quantidade: number }
type OpmeRow = { key: string; item: string; descricao: string; quantidade: number; fornecedor: string }
type EquipRow = { key: string; equipamento: string; observacoes: string; quantidade: number }
type SangueRow = { key: string; item: string; quantidade: number }
type CaixaRow = { key: string; caixa: string; observacoes: string; quantidade: number }
type AnexoPendente = { key: string; categoria: CategoriaAnexo; file: File }

let uidSeq = 0
function uid(): string {
  uidSeq += 1
  return `row-${uidSeq}`
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

const EMPTY_FORM: FormState = {
  hospital: '',
  medicoId: '',
  medicoNome: '',
  pacienteModo: 'novo',
  pacienteId: null,
  pacienteBusca: '',
  nome: '',
  cpf: '',
  rne: '',
  passaporte: '',
  sexo: '',
  dataNascimento: '',
  convenio: '',
  plano: '',
  carteirinha: '',
  email: '',
  telefone: '',
  celular: '',
  whatsapp: '',
  dataPrevista: '',
  horaPrevista: '',
  duracao: '',
  carater: 'eletiva',
  bloco: '',
  possuiOpme: null,
  tecnica: '',
  regiao: '',
  observacoesMedico: '',
  solicitacao: 'pendente',
  regime: '',
  diarias: '',
  procedencia: '',
  codigoAtendimento: '',
  acomodacao: '',
  classificacaoGestacional: '',
  idadeGestacional: '',
  alergicoLatex: null,
  necessidadesEspeciais: null,
  indicacaoClinica: '',
  dataEntrada: '',
  vencimentoHospital: '',
  vencimentoConvenio: '',
  liminar: false,
  parcial: false,
}

const SELECT_CLASS = 'h-10 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring'
const AREA_CLASS =
  'min-h-20 w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring'

export function SolicitacaoCirurgiaPage() {
  const { cirurgiaId } = useParams()
  const editing = Boolean(cirurgiaId)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const role = useAuth((state) => state.user?.type ?? 'user')
  const user = useAuth((state) => state.user)
  const isMedico = role === 'medico'
  const myMedicoId = user?.medicoId ?? ''
  const podeExcluirAnexo = role === 'admin'
  const medicoIdEfetivo = isMedico ? myMedicoId : undefined

  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY_FORM,
    medicoId: isMedico ? (user?.medicoId ?? '') : '',
    medicoNome: isMedico ? (user?.name ?? '') : '',
  }))
  const [procedimentos, setProcedimentos] = useState<ProcRow[]>([
    { key: uid(), nome: '', particular: false, lateralidade: '', quantidade: 1 },
  ])
  const [opmeRows, setOpmeRows] = useState<OpmeRow[]>([])
  const [equipamentos, setEquipamentos] = useState<EquipRow[]>([])
  const [sangue, setSangue] = useState<SangueRow[]>([])
  const [caixas, setCaixas] = useState<CaixaRow[]>([])
  const [anexosPendentes, setAnexosPendentes] = useState<AnexoPendente[]>([])
  const [uploadingAnexoKey, setUploadingAnexoKey] = useState<string | null>(null)
  const [saving, setSaving] = useState<'rascunho' | 'enviar' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [populated, setPopulated] = useState(false)
  const [opmePopulated, setOpmePopulated] = useState(false)
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const sugestoes = useQuery({ queryKey: ['cirurgias', 'sugestoes'], queryFn: () => api.cirurgias.sugestoes() })
  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list(), enabled: !isMedico })
  const pacientes = useQuery({ queryKey: ['pacientes', 'todos'], queryFn: () => api.pacientes.list() })
  const cirurgiaQuery = useQuery({
    queryKey: ['cirurgias', 'editar', cirurgiaId],
    queryFn: () => api.cirurgias.get(cirurgiaId ?? ''),
    enabled: editing,
  })
  const opmeQuery = useQuery({
    queryKey: ['opme', cirurgiaId],
    queryFn: () => api.opme.list(cirurgiaId ?? ''),
    enabled: editing,
  })
  const anexosQuery = useQuery({
    queryKey: ['arquivos', 'cirurgia', cirurgiaId],
    queryFn: () => api.arquivos.list({ cirurgiaId: cirurgiaId ?? '', limit: 5000 }),
    enabled: editing,
  })

  // Carrega o formulário em modo de edição (cirurgia + paciente + OPME).
  useEffect(() => {
    const c = cirurgiaQuery.data
    if (!c || populated || !pacientes.data || (!isMedico && !medicos.data)) return
    const p = pacientes.data.find((item) => item.id === c.pacienteId)
    const medico = (medicos.data ?? []).find((item) => item.id === c.medicoId)
    setForm({
      ...EMPTY_FORM,
      hospital: c.hospital ?? '',
      medicoId: isMedico ? myMedicoId : c.medicoId,
      medicoNome: isMedico ? (user?.name ?? '') : (medico?.nome ?? ''),
      pacienteModo: 'existente',
      pacienteId: c.pacienteId,
      pacienteBusca: p?.nome ?? '',
      nome: p?.nome ?? '',
      cpf: p?.cpf ?? '',
      rne: p?.rne ?? '',
      passaporte: p?.passaporte ?? '',
      sexo: (p?.sexo ?? '') as FormState['sexo'],
      dataNascimento: p?.dataNascimento ? p.dataNascimento.slice(0, 10) : '',
      convenio: p?.convenio ?? '',
      plano: p?.plano ?? '',
      carteirinha: p?.carteirinha ?? '',
      email: p?.email ?? '',
      telefone: p?.telefone ?? '',
      celular: p?.celular ?? '',
      whatsapp: p?.whatsapp ?? '',
      dataPrevista: c.dataPrevista ? c.dataPrevista.slice(0, 10) : '',
      horaPrevista: c.horaPrevista ?? '',
      duracao: c.duracao ?? '',
      carater: c.tipo === 'urgencia' ? 'urgencia' : 'eletiva',
      bloco: c.bloco ?? '',
      possuiOpme: Boolean(c.temOpme) || (opmeQuery.data?.length ?? 0) > 0,
      tecnica: c.tecnica ?? '',
      regiao: c.regiao ?? '',
      observacoesMedico: c.observacoesMedico ?? '',
      solicitacao: c.solicitacao ?? 'pendente',
      regime: c.regime ?? '',
      diarias: c.diarias ?? '',
      procedencia: c.procedencia ?? '',
      codigoAtendimento: c.codigoAtendimento ?? '',
      acomodacao: c.acomodacao ?? '',
      classificacaoGestacional: c.classificacaoGestacional ?? '',
      idadeGestacional: c.idadeGestacional ?? '',
      alergicoLatex: typeof c.alergicoLatex === 'boolean' ? c.alergicoLatex : null,
      necessidadesEspeciais: typeof c.necessidadesEspeciais === 'boolean' ? c.necessidadesEspeciais : null,
      indicacaoClinica: c.indicacaoClinica ?? '',
      dataEntrada: c.dataEntrada ? c.dataEntrada.slice(0, 10) : '',
      vencimentoHospital: c.vencimentoHospital ? c.vencimentoHospital.slice(0, 10) : '',
      vencimentoConvenio: c.vencimentoConvenio ? c.vencimentoConvenio.slice(0, 10) : '',
      liminar: Boolean(c.liminar),
      parcial: Boolean(c.parcial),
    })
    const procedimentoBase = c.procedimento && c.procedimento !== 'Rascunho' ? c.procedimento : ''
    setProcedimentos(
      c.procedimentos && c.procedimentos.length > 0
        ? c.procedimentos.map((item) => ({
            key: uid(),
            nome: item.nome,
            particular: Boolean(item.particular),
            lateralidade: (item.lateralidade ?? '') as Lateralidade,
            quantidade: item.quantidade || 1,
          }))
        : [{ key: uid(), nome: procedimentoBase, particular: false, lateralidade: '', quantidade: 1 }],
    )
    setEquipamentos(
      (c.equipamentos ?? []).map((item) => ({
        key: uid(),
        equipamento: item.equipamento ?? '',
        observacoes: item.observacoes ?? '',
        quantidade: item.quantidade || 1,
      })),
    )
    setSangue((c.sangue ?? []).map((item) => ({ key: uid(), item: item.item ?? '', quantidade: item.quantidade || 1 })))
    setCaixas(
      (c.caixas ?? []).map((item) => ({
        key: uid(),
        caixa: item.caixa ?? '',
        observacoes: item.observacoes ?? '',
        quantidade: item.quantidade || 1,
      })),
    )
    setPopulated(true)
  }, [cirurgiaQuery.data, pacientes.data, medicos.data, populated, opmeQuery.data, isMedico, myMedicoId, user?.name])

  useEffect(() => {
    const lista = opmeQuery.data
    if (!editing || !lista || opmePopulated) return
    setOpmeRows(
      lista.map((item) => ({
        key: uid(),
        item: item.item,
        descricao: item.descricao ?? '',
        quantidade: item.quantidade || 1,
        fornecedor: item.fornecedor ?? '',
      })),
    )
    // Se já existem itens de OPME vinculados, "Possui OPME" precisa ficar Sim.
    if (lista.length > 0) {
      setForm((prev) => (prev.possuiOpme === true ? prev : { ...prev, possuiOpme: true }))
    }
    setOpmePopulated(true)
  }, [editing, opmeQuery.data, opmePopulated])

  const hospitais = sugestoes.data?.hospitais ?? []
  const convenios = sugestoes.data?.convenios ?? []
  const planos = sugestoes.data?.planos ?? []
  const tecnicas = sugestoes.data?.tecnicas ?? []
  const regioes = sugestoes.data?.regioes ?? []
  const procedimentosSugeridos = sugestoes.data?.procedimentos ?? []
  const materiais = sugestoes.data?.materiais ?? []
  const fornecedores = sugestoes.data?.fornecedores ?? []

  const medicoOptions = useMemo<SuggestOption[]>(
    () =>
      (medicos.data ?? []).map((m) => ({
        value: m.id,
        label: m.nome,
        description: `CRM ${m.crm}/${m.uf} · ${m.especialidade}`,
      })),
    [medicos.data],
  )

  const pacienteOptions = useMemo<SuggestOption[]>(
    () =>
      (pacientes.data ?? []).map((p) => ({
        value: p.id,
        label: p.nome,
        description: [p.cpf, p.carteirinha, p.convenio, p.dataNascimento ? p.dataNascimento.slice(0, 10) : null]
          .filter(Boolean)
          .join(' · '),
      })),
    [pacientes.data],
  )

  const carregandoEdicao = editing && (!populated || cirurgiaQuery.isLoading || opmeQuery.isLoading)
  const erroCarregamentoEdicao =
    editing && (cirurgiaQuery.isError || opmeQuery.isError || pacientes.isError || (!isMedico && medicos.isError))

  function updateForm(patch: Partial<FormState>) {
    setForm((prev) => ({ ...prev, ...patch }))
  }

  function alterarPossuiOpme(valor: string) {
    const proximo: boolean | null = valor === 'sim' ? true : valor === 'nao' ? false : null
    if (proximo === false) {
      const temItens = opmeRows.some(
        (o) => o.item.trim() || o.descricao.trim() || o.fornecedor.trim(),
      )
      if (temItens) {
        const confirmado = window.confirm(
          'Existem itens de OPME preenchidos. Ao marcar “Possui OPME? = Não” e salvar, esses itens serão removidos. Continuar?',
        )
        if (!confirmado) return
      }
    }
    updateForm({ possuiOpme: proximo })
  }

  function trocarModoPaciente(modo: 'existente' | 'novo') {
    updateForm({
      pacienteModo: modo,
      pacienteId: null,
      pacienteBusca: '',
      nome: '',
      cpf: '',
      rne: '',
      passaporte: '',
      sexo: '',
      dataNascimento: '',
      convenio: '',
      plano: '',
      carteirinha: '',
      email: '',
      telefone: '',
      celular: '',
      whatsapp: '',
    })
  }

  function selecionarPaciente(option: SuggestOption) {
    const p = (pacientes.data ?? []).find((item) => item.id === option.value)
    if (!p) return
    updateForm({
      pacienteModo: 'existente',
      pacienteId: p.id,
      pacienteBusca: p.nome,
      nome: p.nome,
      cpf: p.cpf ?? '',
      rne: p.rne ?? '',
      passaporte: p.passaporte ?? '',
      sexo: (p.sexo ?? '') as FormState['sexo'],
      dataNascimento: p.dataNascimento ? p.dataNascimento.slice(0, 10) : '',
      convenio: p.convenio ?? '',
      plano: p.plano ?? '',
      carteirinha: p.carteirinha ?? '',
      email: p.email ?? '',
      telefone: p.telefone ?? '',
      celular: p.celular ?? '',
      whatsapp: p.whatsapp ?? '',
    })
  }

  function setMedicoTexto(texto: string) {
    const found = (medicos.data ?? []).find((m) => normalize(m.nome) === normalize(texto))
    updateForm({ medicoNome: texto, medicoId: found?.id ?? '' })
  }

  function addRow<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, row: T) {
    setter((prev) => [...prev, row])
  }

  function removeRow<T extends { key: string }>(setter: React.Dispatch<React.SetStateAction<T[]>>, key: string) {
    setter((prev) => prev.filter((item) => item.key !== key))
  }

  function addAnexos(categoria: CategoriaAnexo, files: FileList | null) {
    if (!files || files.length === 0) return
    const novos: AnexoPendente[] = []
    const problemas: string[] = []
    for (const file of Array.from(files)) {
      const problema = validarAnexo(file)
      if (problema) problemas.push(`${file.name}: ${problema}`)
      else novos.push({ key: uid(), categoria, file })
    }
    if (novos.length > 0) setAnexosPendentes((prev) => [...prev, ...novos])
    if (problemas.length > 0) setError(`Alguns arquivos não foram adicionados: ${problemas.join('; ')}`)
    else setError(null)
  }

  async function removerAnexoSalvo(id: string) {
    if (!window.confirm('Remover este anexo? Esta ação não pode ser desfeita.')) return
    setError(null)
    try {
      await api.arquivos.remove(id)
      await queryClient.invalidateQueries({ queryKey: ['arquivos'] })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível remover o anexo.')
    }
  }

  function validarRascunho(): string | null {
    if (form.pacienteModo === 'novo' && !form.nome.trim()) {
      return 'Informe o nome do paciente para salvar o rascunho.'
    }
    if (form.pacienteModo === 'existente' && !form.pacienteId) {
      return 'Selecione o paciente para salvar o rascunho.'
    }
    return null
  }

  // Obrigatórios do envio (formulário reduzido): Hospital, Nome completo, Sexo,
  // Dt. nascimento, Convênio e Celular (ou telefone). O restante é opcional.
  function validarEnvio(): string | null {
    if (form.pacienteModo === 'existente' && !form.pacienteId) {
      return 'Selecione o paciente na lista de sugestões.'
    }
    if (!form.hospital.trim()) return 'Informe o hospital (unidade hospitalar).'
    if (!form.nome.trim()) return 'Informe o nome do paciente.'
    if (!form.sexo) return 'Informe o sexo do paciente.'
    if (!form.dataNascimento) return 'Informe a data de nascimento do paciente.'
    if (!form.convenio.trim()) return 'Informe o convênio.'
    if (!form.celular.trim() && !form.telefone.trim()) return 'Informe o celular (ou telefone) do paciente.'
    return null
  }

  async function salvar(rascunho: boolean) {
    setError(null)
    const problema = rascunho ? validarRascunho() : validarEnvio()
    if (problema) {
      setError(problema)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (editing && !opmePopulated) {
      setError('Aguarde o carregamento dos itens OPME para salvar.')
      return
    }
    if (
      rascunho &&
      editing &&
      cirurgiaQuery.data &&
      !cirurgiaQuery.data.rascunho &&
      !window.confirm(
        'Esta solicitação já foi enviada. Salvar como rascunho vai voltar o status para rascunho. Continuar?',
      )
    ) {
      return
    }
    setSaving(rascunho ? 'rascunho' : 'enviar')
    try {
      const pacientePayload = {
        nome: form.nome.trim(),
        cpf: form.cpf.trim() || null,
        rne: form.rne.trim() || null,
        passaporte: form.passaporte.trim() || null,
        sexo: form.sexo || null,
        dataNascimento: form.dataNascimento || null,
        convenio: form.convenio.trim() || null,
        plano: form.plano.trim() || null,
        carteirinha: form.carteirinha.trim() || null,
        email: form.email.trim() || null,
        telefone: form.telefone.trim() || null,
        celular: form.celular.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
      }

      let pacienteId = form.pacienteId
      if (form.pacienteModo === 'existente') {
        if (!pacienteId) {
          setError('Selecione o paciente na lista de sugestões.')
          return
        }
        await api.pacientes.update(pacienteId, pacientePayload)
      } else if (pacienteId) {
        // Paciente já criado em tentativa anterior: atualiza em vez de duplicar.
        await api.pacientes.update(pacienteId, pacientePayload)
      } else {
        const criado = await api.pacientes.create(pacientePayload)
        pacienteId = criado.id
        // Mantém o paciente criado selecionado para que uma nova tentativa não crie outro.
        updateForm({ pacienteModo: 'existente', pacienteId: criado.id, pacienteBusca: form.nome.trim() })
      }
      await queryClient.invalidateQueries({ queryKey: ['pacientes'] })
      if (!pacienteId) {
        setError('Selecione o paciente na lista de sugestões.')
        return
      }

      const procsValidos = procedimentos
        .filter((p) => p.nome.trim().length >= 2)
        .map((p) => ({
          nome: p.nome.trim(),
          particular: p.particular,
          lateralidade: p.lateralidade,
          quantidade: p.quantidade,
        }))

      const original = cirurgiaQuery.data
      const origHosp = original?.vencimentoHospital ?? ''
      const origConv = original?.vencimentoConvenio ?? ''
      const payload = {
        pacienteId,
        medicoId: medicoIdEfetivo ?? form.medicoId,
        hospital: form.hospital.trim() || null,
        // Campos administrativos (datas/vencimentos/liminar/parcial) não são
        // enviados pelo médico: a API os mantém e somente admin/secretariado/assistente editam.
        ...(isMedico
          ? {}
          : {
              dataEntrada: form.dataEntrada || null,
              // Vencimentos só são enviados quando alterados manualmente; assim a API
              // recalcula (+7/+21 dias úteis) quando a data de envio muda.
              vencimentoHospital: form.vencimentoHospital !== origHosp ? form.vencimentoHospital || null : undefined,
              vencimentoConvenio: form.vencimentoConvenio !== origConv ? form.vencimentoConvenio || null : undefined,
              liminar: form.liminar,
              parcial: form.parcial,
            }),
        dataPrevista: form.dataPrevista || null,
        tipo: form.carater,
        temOpme: form.possuiOpme === true,
        solicitacao: form.solicitacao,
        rascunho,
        validarCompleto: !rascunho,
        horaPrevista: form.horaPrevista.trim() || null,
        duracao: form.duracao.trim() || null,
        bloco: form.bloco.trim() || null,
        tecnica: form.tecnica.trim() || null,
        regiao: form.regiao.trim() || null,
        observacoesMedico: form.observacoesMedico.trim() || null,
        regime: form.regime.trim() || null,
        diarias: form.diarias.trim() || null,
        procedencia: form.procedencia.trim() || null,
        codigoAtendimento: form.codigoAtendimento.trim() || null,
        acomodacao: form.acomodacao.trim() || null,
        classificacaoGestacional: form.classificacaoGestacional.trim() || null,
        idadeGestacional: form.idadeGestacional.trim() || null,
        alergicoLatex: form.alergicoLatex,
        necessidadesEspeciais: form.necessidadesEspeciais,
        procedimentos: procsValidos,
        indicacaoClinica: form.indicacaoClinica.trim() || null,
        equipamentos: equipamentos
          .filter((e) => e.equipamento.trim() || e.observacoes.trim())
          .map((e) => ({
            equipamento: e.equipamento.trim(),
            observacoes: e.observacoes.trim(),
            quantidade: e.quantidade,
          })),
        sangue: sangue
          .filter((s) => s.item.trim())
          .map((s) => ({ item: s.item.trim(), quantidade: s.quantidade })),
        caixas: caixas
          .filter((c) => c.caixa.trim() || c.observacoes.trim())
          .map((c) => ({
            caixa: c.caixa.trim(),
            observacoes: c.observacoes.trim(),
            quantidade: c.quantidade,
          })),
        opme: form.possuiOpme === true
          ? opmeRows
              .filter((o) => o.item.trim())
              .map((o) => ({
                item: o.item.trim(),
                descricao: o.descricao.trim() || null,
                quantidade: o.quantidade,
                fornecedor: o.fornecedor.trim() || null,
              }))
          : [],
      }

      const cirurgia =
        editing && cirurgiaId
          ? await api.cirurgias.update(cirurgiaId, payload)
          : await api.cirurgias.create(payload)
      await queryClient.invalidateQueries({ queryKey: ['cirurgias'] })
      await queryClient.invalidateQueries({ queryKey: ['opme'] })

      const falhas: string[] = []
      let restantes = [...anexosPendentes]
      // Fila sequencial: um arquivo por vez; falha em um não impede os demais.
      for (const anexo of anexosPendentes) {
        const problema = validarAnexo(anexo.file)
        if (problema) {
          falhas.push(`${anexo.file.name}: ${problema}`)
          restantes = restantes.filter((item) => item.key !== anexo.key)
          continue
        }
        setUploadingAnexoKey(anexo.key)
        try {
          const base64 = await fileToBase64(anexo.file)
          await api.arquivos.upload({
            nomeOriginal: anexo.file.name,
            contentType: anexo.file.type || 'application/octet-stream',
            base64,
            tipo: anexo.categoria,
            medicoId: medicoIdEfetivo ?? form.medicoId,
            pacienteId: pacienteId as string,
            cirurgiaId: cirurgia.id,
            hospital: form.hospital.trim() || undefined,
            data: new Date().toISOString().slice(0, 10),
          })
          restantes = restantes.filter((item) => item.key !== anexo.key)
          setAnexosPendentes(restantes)
        } catch (cause) {
          falhas.push(`${anexo.file.name}: ${cause instanceof Error ? cause.message : 'falha ao enviar'}`)
        } finally {
          setUploadingAnexoKey(null)
        }
      }
      setAnexosPendentes(restantes)
      await queryClient.invalidateQueries({ queryKey: ['arquivos'] })

      if (falhas.length > 0) {
        setError(`Solicitação salva, mas alguns anexos não foram enviados: ${falhas.join('; ')}`)
        if (!editing || cirurgiaId !== cirurgia.id) {
          navigate(`/cirurgias/${cirurgia.id}/editar`, { replace: true })
        }
        return
      }
      toast.success(rascunho ? 'Rascunho salvo com sucesso.' : 'Solicitação enviada com sucesso.')
      navigate('/cirurgias')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a solicitação.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSaving(null)
    }
  }

  function anexosDaCategoria(categoria: CategoriaAnexo) {
    const lista = anexosQuery.data ?? []
    return lista.filter((d) =>
      d.tipo === categoria
        ? true
        : categoria === 'OUTROS DOCUMENTOS' &&
          !(CATEGORIAS_ANEXO as readonly string[]).includes(d.tipo),
    )
  }

  if (erroCarregamentoEdicao) {
    return (
      <>
        <PageHeader title="Editar Solicitação de Cirurgia" description="Não foi possível carregar os dados do formulário." />
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-6 text-sm">
          <p role="alert" className="text-destructive">
            Não foi possível carregar os dados desta solicitação. Verifique sua conexão e tente novamente.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate('/cirurgias')}>
              <ArrowLeft aria-hidden="true" />
              Voltar para solicitações
            </Button>
            <Button
              onClick={() => {
                if (cirurgiaQuery.isError) void cirurgiaQuery.refetch()
                if (opmeQuery.isError) void opmeQuery.refetch()
                if (pacientes.isError) void pacientes.refetch()
                if (medicos.isError) void medicos.refetch()
              }}
            >
              Tentar novamente
            </Button>
          </div>
        </div>
      </>
    )
  }

  if (carregandoEdicao) {
    return (
      <>
        <PageHeader title="Editar Solicitação de Cirurgia" description="Carregando dados do formulário…" />
        <div className="flex items-center gap-2 rounded-xl border bg-card p-6 text-sm text-muted-foreground">
          <Loader2 className="animate-spin" aria-hidden="true" />
          Carregando…
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={editing ? 'Editar Solicitação de Cirurgia' : 'Solicitação de Cirurgia'}
        description="Preencha os dados do paciente, da cirurgia, OPME e anexe os documentos em um único formulário."
        actions={
          <Button variant="outline" className="h-9 px-4" onClick={() => navigate('/cirurgias')}>
            <ArrowLeft aria-hidden="true" />
            Voltar para solicitações
          </Button>
        }
      />

      <form
        className="flex flex-col gap-5 pb-4"
        onKeyDown={(event) => {
          // Enter em campos de texto não deve enviar o formulário inteiro;
          // o envio acontece somente pelo botão "Enviar".
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
            event.preventDefault()
          }
        }}
        onSubmit={(event) => {
          event.preventDefault()
          void salvar(false)
        }}
      >
        {error ? (
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        {/* 1. Unidade hospitalar */}
        <Section icon={<Scissors className="size-4" />} title="Unidade hospitalar">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Hospital" required>
              <SuggestInput
                id="sc-hospital"
                value={form.hospital}
                onValueChange={(value) => updateForm({ hospital: value })}
                suggestions={hospitais}
                placeholder="Nome do hospital"
              />
            </Field>
            <div className="flex flex-col gap-1.5">
              <Label>Favoritos</Label>
              {hospitais.length === 0 ? (
                <p className="text-xs text-muted-foreground">Os hospitais usados aparecerão aqui como atalhos.</p>
              ) : (
                <div className="flex flex-wrap gap-2" aria-label="Hospitais favoritos">
                  {hospitais.slice(0, 6).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => updateForm({ hospital: h })}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs transition-colors hover:bg-muted',
                        form.hospital === h ? 'border-primary bg-secondary text-secondary-foreground' : 'bg-card',
                      )}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Section>

        {/* 2. Paciente */}
        <Section icon={<Users className="size-4" />} title="Paciente">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border bg-card p-1">
              <Button
                size="sm"
                variant={form.pacienteModo === 'novo' ? 'secondary' : 'ghost'}
                onClick={() => trocarModoPaciente('novo')}
              >
                Novo paciente
              </Button>
              <Button
                size="sm"
                variant={form.pacienteModo === 'existente' ? 'secondary' : 'ghost'}
                onClick={() => trocarModoPaciente('existente')}
              >
                Selecionar paciente
              </Button>
            </div>
            {form.pacienteModo === 'existente' ? (
              <div className="min-w-64 flex-1">
                <SuggestInput
                  id="sc-paciente"
                  value={form.pacienteBusca}
                  onValueChange={(value) => {
                    const match = pacientes.data?.find((p) => p.nome === value)
                    if (match) {
                      selecionarPaciente({ value: match.id, label: match.nome })
                      return
                    }
                    // Ao alterar a busca, o paciente selecionado deixa de valer:
                    // limpa os dados para não salvar/duplicar paciente errado.
                    updateForm({
                      pacienteBusca: value,
                      pacienteId: null,
                      nome: '',
                      cpf: '',
                      rne: '',
                      passaporte: '',
                      sexo: '',
                      dataNascimento: '',
                      convenio: '',
                      plano: '',
                      carteirinha: '',
                      email: '',
                      telefone: '',
                      celular: '',
                      whatsapp: '',
                    })
                  }}
                  onSelect={selecionarPaciente}
                  suggestions={pacienteOptions}
                  highlightLastUsed={false}
                  placeholder="Buscar paciente por nome, CPF ou carteirinha"
                  ariaLabel="Selecionar paciente"
                />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Cadastro do paciente feito aqui mesmo, sem sair do formulário.
              </p>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Nome completo" required className="md:col-span-2">
              <Input
                id="sc-nome"
                value={form.nome}
                onChange={(event) => updateForm({ nome: event.target.value })}
                placeholder="Nome do paciente"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Sexo" required>
              <select
                id="sc-sexo"
                value={form.sexo}
                onChange={(event) => updateForm({ sexo: event.target.value as FormState['sexo'] })}
                className={SELECT_CLASS}
              >
                <option value="">Selecione…</option>
                <option value="masculino">Masculino</option>
                <option value="feminino">Feminino</option>
                <option value="outro">Outro</option>
              </select>
            </Field>
            <Field label="CPF">
              <Input
                id="sc-cpf"
                value={form.cpf}
                onChange={(event) => updateForm({ cpf: event.target.value })}
                placeholder="000.000.000-00"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="RNE">
              <Input
                id="sc-rne"
                value={form.rne}
                onChange={(event) => updateForm({ rne: event.target.value })}
                placeholder="Registro nacional de estrangeiro"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Passaporte">
              <Input
                id="sc-passaporte"
                value={form.passaporte}
                onChange={(event) => updateForm({ passaporte: event.target.value })}
                placeholder="Número do passaporte"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Dt. nascimento" required>
              <Input
                id="sc-nascimento"
                type="date"
                value={form.dataNascimento}
                onChange={(event) => updateForm({ dataNascimento: event.target.value })}
                className="h-10 bg-card"
              />
            </Field>
          </div>
        </Section>

        {/* 3. Convênio */}
        <Section icon={<Wallet className="size-4" />} title="Convênio">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Convênio" required>
              <SuggestInput
                id="sc-convenio"
                value={form.convenio}
                onValueChange={(value) => updateForm({ convenio: value })}
                suggestions={convenios}
                highlightLastUsed={false}
                placeholder="Ex.: BRADESCO SAÚDE"
              />
            </Field>
            <Field label="Plano">
              <SuggestInput
                id="sc-plano"
                value={form.plano}
                onValueChange={(value) => updateForm({ plano: value })}
                suggestions={planos}
                highlightLastUsed={false}
                placeholder="Ex.: Enfermaria / Apartamento"
              />
            </Field>
            <Field label="Número da carteira">
              <Input
                id="sc-carteirinha"
                value={form.carteirinha}
                onChange={(event) => updateForm({ carteirinha: event.target.value })}
                placeholder="Número da carteirinha"
                className="h-10 bg-card"
              />
            </Field>
          </div>
        </Section>

        {/* 4. Contato paciente */}
        <Section icon={<Users className="size-4" />} title="Contato paciente">
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="E-mail">
              <Input
                id="sc-email"
                type="email"
                value={form.email}
                onChange={(event) => updateForm({ email: event.target.value })}
                placeholder="paciente@email.com"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Telefone">
              <Input
                id="sc-telefone"
                value={form.telefone}
                onChange={(event) => updateForm({ telefone: event.target.value })}
                placeholder="(71) 99999-9999"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Celular (ou telefone)" required>
              <Input
                id="sc-celular"
                value={form.celular}
                onChange={(event) => updateForm({ celular: event.target.value })}
                placeholder="(71) 99999-9999"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Celular WhatsApp">
              <Input
                id="sc-whatsapp"
                value={form.whatsapp}
                onChange={(event) => updateForm({ whatsapp: event.target.value })}
                placeholder="(71) 99999-9999"
                className="h-10 bg-card"
              />
            </Field>
          </div>
        </Section>

        {/* 5. Agenda */}
        <Section icon={<CalendarDays className="size-4" />} title="Agenda">
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-4">
            <Field label="Médico">
              {isMedico ? (
                <Input
                  id="sc-medico"
                  value={form.medicoNome || user?.name || 'Médico vinculado'}
                  disabled
                  className="h-10 bg-card"
                />
              ) : (
                <SuggestInput
                  id="sc-medico"
                  value={form.medicoNome}
                  onValueChange={setMedicoTexto}
                  onSelect={(option) => updateForm({ medicoId: option.value, medicoNome: option.label })}
                  suggestions={medicoOptions}
                  highlightLastUsed={false}
                  placeholder="Digite ou selecione o médico"
                  ariaLabel="Médico"
                />
              )}
            </Field>
            <Field label="Data prevista">
              <Input
                id="sc-data"
                type="date"
                value={form.dataPrevista}
                onChange={(event) => updateForm({ dataPrevista: event.target.value })}
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Hora prevista">
              <Input
                id="sc-hora"
                type="time"
                value={form.horaPrevista}
                onChange={(event) => updateForm({ horaPrevista: event.target.value })}
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Duração">
              <Input
                id="sc-duracao"
                value={form.duracao}
                onChange={(event) => updateForm({ duracao: event.target.value })}
                placeholder="Ex.: 2h"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Caráter">
              <select
                id="sc-carater"
                value={form.carater}
                onChange={(event) => updateForm({ carater: event.target.value as FormState['carater'] })}
                className={SELECT_CLASS}
              >
                <option value="eletiva">Eletiva</option>
                <option value="urgencia">Urgência</option>
              </select>
            </Field>
            <Field label="Bloco">
              <SuggestInput
                value={form.bloco}
                onValueChange={(value) => updateForm({ bloco: value })}
                suggestions={sugestoes.data?.blocos ?? []}
                placeholder="Ex.: Bloco 1"
              />
            </Field>
            <Field label="Possui OPME?">
              <select
                id="sc-opme"
                value={form.possuiOpme === null ? '' : form.possuiOpme ? 'sim' : 'nao'}
                onChange={(event) => alterarPossuiOpme(event.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Selecione…</option>
                <option value="nao">Não</option>
                <option value="sim">Sim</option>
              </select>
            </Field>
            <Field label="Técnica">
              <SuggestInput
                id="sc-tecnica"
                value={form.tecnica}
                onValueChange={(value) => updateForm({ tecnica: value })}
                suggestions={tecnicas}
                placeholder="Ex.: Vídeo"
              />
            </Field>
            <Field label="Região">
              <SuggestInput
                value={form.regiao}
                onValueChange={(value) => updateForm({ regiao: value })}
                suggestions={regioes}
                placeholder="Ex.: Joelho direito"
              />
            </Field>
            <Field label="Status da solicitação">
              <select
                id="sc-status"
                value={form.solicitacao}
                onChange={(event) => updateForm({ solicitacao: event.target.value as SolicitacaoStatus })}
                className={SELECT_CLASS}
              >
                {SOLICITACAO_STATUS.map((s) => (
                  <option key={s} value={s}>
                    {SOLICITACAO_LABEL[s]}
                  </option>
                ))}
              </select>
            </Field>
            {!isMedico && (
              <>
                <Field label="Data de envio">
                  <Input
                    id="sc-data-entrada"
                    type="date"
                    value={form.dataEntrada}
                    onChange={(event) => updateForm({ dataEntrada: event.target.value })}
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Venc. hospital">
                  <Input
                    id="sc-venc-hospital"
                    type="date"
                    value={form.vencimentoHospital}
                    onChange={(event) => updateForm({ vencimentoHospital: event.target.value })}
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Venc. convênio">
                  <Input
                    id="sc-venc-convenio"
                    type="date"
                    value={form.vencimentoConvenio}
                    onChange={(event) => updateForm({ vencimentoConvenio: event.target.value })}
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Liminar">
                  <select
                    id="sc-liminar"
                    value={form.liminar ? 'sim' : 'nao'}
                    onChange={(event) => updateForm({ liminar: event.target.value === 'sim' })}
                    className={SELECT_CLASS}
                  >
                    <option value="nao">Não</option>
                    <option value="sim">Sim</option>
                  </select>
                </Field>
                <Field label="Parcial">
                  <select
                    id="sc-parcial"
                    value={form.parcial ? 'sim' : 'nao'}
                    onChange={(event) => updateForm({ parcial: event.target.value === 'sim' })}
                    className={SELECT_CLASS}
                  >
                    <option value="nao">Não</option>
                    <option value="sim">Sim</option>
                  </select>
                </Field>
              </>
            )}
            <Field label="Observações do médico" className="md:col-span-3 xl:col-span-4">
              <textarea
                id="sc-obs-medico"
                value={form.observacoesMedico}
                onChange={(event) => updateForm({ observacoesMedico: event.target.value })}
                rows={2}
                placeholder="Observações do médico"
                className={AREA_CLASS}
              />
            </Field>
          </div>
        </Section>

        {/* 6. Internação */}
        <Section icon={<ClipboardCheck className="size-4" />} title="Internação">
          <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-4">
            <Field label="Regime">
              <Input
                id="sc-regime"
                value={form.regime}
                onChange={(event) => updateForm({ regime: event.target.value })}
                placeholder="Ex.: Internação"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Diárias">
              <Input
                id="sc-diarias"
                value={form.diarias}
                onChange={(event) => updateForm({ diarias: event.target.value })}
                placeholder="Ex.: 1"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Procedência">
              <Input
                id="sc-procedencia"
                value={form.procedencia}
                onChange={(event) => updateForm({ procedencia: event.target.value })}
                placeholder="Ex.: Domiciliar"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Código do atendimento">
              <Input
                id="sc-codigo"
                value={form.codigoAtendimento}
                onChange={(event) => updateForm({ codigoAtendimento: event.target.value })}
                placeholder="Código do atendimento"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Acomodação">
              <Input
                id="sc-acomodacao"
                value={form.acomodacao}
                onChange={(event) => updateForm({ acomodacao: event.target.value })}
                placeholder="Ex.: Apartamento"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Classificação gestacional">
              <Input
                id="sc-classificacao"
                value={form.classificacaoGestacional}
                onChange={(event) => updateForm({ classificacaoGestacional: event.target.value })}
                placeholder="Ex.: Gestante"
                className="h-10 bg-card"
              />
            </Field>
            <Field label="Idade gestacional">
              <Input
                id="sc-idade-gestacional"
                value={form.idadeGestacional}
                onChange={(event) => updateForm({ idadeGestacional: event.target.value })}
                placeholder="Ex.: 28 semanas"
                className="h-10 bg-card"
              />
            </Field>
          </div>
        </Section>

        {/* 7. Ficha clínica */}
        <Section icon={<Stethoscope className="size-4" />} title="Ficha clínica">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Alérgico a látex?">
              <select
                value={form.alergicoLatex === null ? '' : form.alergicoLatex ? 'sim' : 'nao'}
                id="sc-latex"
                onChange={(event) =>
                  updateForm({
                    alergicoLatex: event.target.value === '' ? null : event.target.value === 'sim',
                  })
                }
                className={SELECT_CLASS}
              >
                <option value="">Selecione…</option>
                <option value="nao">Não</option>
                <option value="sim">Sim</option>
              </select>
            </Field>
            <Field label="Necessidades especiais?">
              <select
                value={form.necessidadesEspeciais === null ? '' : form.necessidadesEspeciais ? 'sim' : 'nao'}
                id="sc-necessidades"
                onChange={(event) =>
                  updateForm({
                    necessidadesEspeciais: event.target.value === '' ? null : event.target.value === 'sim',
                  })
                }
                className={SELECT_CLASS}
              >
                <option value="">Selecione…</option>
                <option value="nao">Não</option>
                <option value="sim">Sim</option>
              </select>
            </Field>
          </div>
        </Section>

        {/* 8. Procedimentos */}
        <Section icon={<Scissors className="size-4" />} title="Procedimentos">
          <div className="flex flex-col gap-3">
            {procedimentos.map((row) => (
              <div key={row.key} className="grid gap-3 rounded-lg border bg-background p-3 md:grid-cols-12 md:items-end">
                <Field label="Procedimento" className="md:col-span-5">
                  <SuggestInput
                    value={row.nome}
                    onValueChange={(value) =>
                      setProcedimentos((prev) => prev.map((item) => (item.key === row.key ? { ...item, nome: value } : item)))
                    }
                    suggestions={procedimentosSugeridos}
                    placeholder="Digite ou selecione o procedimento"
                  />
                </Field>
                <Field label="Lateralidade" className="md:col-span-2">
                  <select
                    value={row.lateralidade}
                    onChange={(event) =>
                      setProcedimentos((prev) =>
                        prev.map((item) =>
                          item.key === row.key ? { ...item, lateralidade: event.target.value as Lateralidade } : item,
                        ),
                      )
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="">Selecione…</option>
                    <option value="Direita">Direita</option>
                    <option value="Esquerda">Esquerda</option>
                    <option value="Bilateral">Bilateral</option>
                    <option value="Não se aplica">Não se aplica</option>
                  </select>
                </Field>
                <Field label="Qtd" className="md:col-span-1">
                  <Input
                    type="number"
                    min={1}
                    value={row.quantidade}
                    onChange={(event) =>
                      setProcedimentos((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, quantidade: Math.max(1, Number(event.target.value) || 1) }
                            : item,
                        ),
                      )
                    }
                    className="h-10 bg-card"
                  />
                </Field>
                <label className="flex h-10 items-center gap-2 text-sm md:col-span-2">
                  <Checkbox
                    checked={row.particular}
                    onCheckedChange={(checked) =>
                      setProcedimentos((prev) =>
                        prev.map((item) => (item.key === row.key ? { ...item, particular: checked } : item)),
                      )
                    }
                  />
                  Particular?
                </label>
                <div className="flex gap-2 md:col-span-2 md:justify-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover procedimento"
                    disabled={procedimentos.length <= 1}
                    onClick={() => removeRow(setProcedimentos, row.key)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
            <div>
              <Button
                variant="outline"
                onClick={() =>
                  addRow(setProcedimentos, {
                    key: uid(),
                    nome: '',
                    particular: false,
                    lateralidade: '',
                    quantidade: 1,
                  })
                }
              >
                <Plus aria-hidden="true" />
                Adicionar procedimento
              </Button>
            </div>
          </div>
        </Section>

        {/* 9. OPME */}
        <Section icon={<Package className="size-4" />} title="OPME">
          {form.possuiOpme !== true ? (
            <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Marque “Possui OPME? = Sim” na seção Agenda para incluir materiais.
            </p>
          ) : null}
          <div className="flex flex-col gap-3">
            {form.possuiOpme === true &&
              opmeRows.map((row) => (
                <div key={row.key} className="grid gap-3 rounded-lg border bg-background p-3 md:grid-cols-12 md:items-end">
                  <Field label="OPME (material)" className="md:col-span-3">
                    <SuggestInput
                      value={row.item}
                      onValueChange={(value) =>
                        setOpmeRows((prev) =>
                          prev.map((item) => (item.key === row.key ? { ...item, item: value } : item)),
                        )
                      }
                      suggestions={materiais}
                      placeholder="Ex.: Placa e parafuso"
                    />
                  </Field>
                  <Field label="Descrição OPME" className="md:col-span-3">
                    <Input
                      value={row.descricao}
                      onChange={(event) =>
                        setOpmeRows((prev) =>
                          prev.map((item) =>
                            item.key === row.key ? { ...item, descricao: event.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Descrição / especificação"
                      className="h-10 bg-card"
                    />
                  </Field>
                  <Field label="Qtd" className="md:col-span-1">
                    <Input
                      type="number"
                      min={1}
                      value={row.quantidade}
                      onChange={(event) =>
                        setOpmeRows((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, quantidade: Math.max(1, Number(event.target.value) || 1) }
                              : item,
                          ),
                        )
                      }
                      className="h-10 bg-card"
                    />
                  </Field>
                  <Field label="Fornecedor" className="md:col-span-3">
                    <SuggestInput
                      value={row.fornecedor}
                      onValueChange={(value) =>
                        setOpmeRows((prev) =>
                          prev.map((item) => (item.key === row.key ? { ...item, fornecedor: value } : item)),
                        )
                      }
                      suggestions={fornecedores}
                      placeholder="Fornecedor (livre)"
                    />
                  </Field>
                  <div className="flex gap-2 md:col-span-2 md:justify-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remover material OPME"
                      onClick={() => removeRow(setOpmeRows, row.key)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            <div>
              <Button
                variant="outline"
                disabled={form.possuiOpme !== true}
                onClick={() =>
                  addRow(setOpmeRows, { key: uid(), item: '', descricao: '', quantidade: 1, fornecedor: '' })
                }
              >
                <Plus aria-hidden="true" />
                Adicionar OPME
              </Button>
            </div>
          </div>
        </Section>

        {/* 10. Indicação clínica */}
        <Section icon={<FileText className="size-4" />} title="Indicação clínica">
          <Field label="Descrição">
            <textarea
              id="sc-indicacao"
              value={form.indicacaoClinica}
              onChange={(event) => updateForm({ indicacaoClinica: event.target.value })}
              rows={3}
              placeholder="Descreva a indicação clínica"
              className={AREA_CLASS}
            />
          </Field>
        </Section>

        {/* 11. Equipamentos */}
        <Section icon={<Stethoscope className="size-4" />} title="Equipamentos">
          <div className="flex flex-col gap-3">
            {equipamentos.map((row) => (
              <div key={row.key} className="grid gap-3 rounded-lg border bg-background p-3 md:grid-cols-12 md:items-end">
                <Field label="Equipamento" className="md:col-span-4">
                  <Input
                    value={row.equipamento}
                    onChange={(event) =>
                      setEquipamentos((prev) =>
                        prev.map((item) =>
                          item.key === row.key ? { ...item, equipamento: event.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Equipamento"
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Observações" className="md:col-span-5">
                  <Input
                    value={row.observacoes}
                    onChange={(event) =>
                      setEquipamentos((prev) =>
                        prev.map((item) =>
                          item.key === row.key ? { ...item, observacoes: event.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Observações"
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Qtd" className="md:col-span-1">
                  <Input
                    type="number"
                    min={1}
                    value={row.quantidade}
                    onChange={(event) =>
                      setEquipamentos((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, quantidade: Math.max(1, Number(event.target.value) || 1) }
                            : item,
                        ),
                      )
                    }
                    className="h-10 bg-card"
                  />
                </Field>
                <div className="flex md:col-span-2 md:justify-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover equipamento"
                    onClick={() => removeRow(setEquipamentos, row.key)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
            <div>
              <Button
                variant="outline"
                onClick={() =>
                  addRow(setEquipamentos, { key: uid(), equipamento: '', observacoes: '', quantidade: 1 })
                }
              >
                <Plus aria-hidden="true" />
                Adicionar equipamento
              </Button>
            </div>
          </div>
        </Section>

        {/* 12. Sangue e hemoderivados */}
        <Section icon={<FileText className="size-4" />} title="Sangue e hemoderivados">
          <div className="flex flex-col gap-3">
            {sangue.map((row) => (
              <div key={row.key} className="grid gap-3 rounded-lg border bg-background p-3 md:grid-cols-12 md:items-end">
                <Field label="Item" className="md:col-span-7">
                  <Input
                    value={row.item}
                    onChange={(event) =>
                      setSangue((prev) =>
                        prev.map((item) => (item.key === row.key ? { ...item, item: event.target.value } : item)),
                      )
                    }
                    placeholder="Ex.: Hemácias"
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Qtd" className="md:col-span-3">
                  <Input
                    type="number"
                    min={1}
                    value={row.quantidade}
                    onChange={(event) =>
                      setSangue((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, quantidade: Math.max(1, Number(event.target.value) || 1) }
                            : item,
                        ),
                      )
                    }
                    className="h-10 bg-card"
                  />
                </Field>
                <div className="flex md:col-span-2 md:justify-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover item de sangue"
                    onClick={() => removeRow(setSangue, row.key)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
            <div>
              <Button variant="outline" onClick={() => addRow(setSangue, { key: uid(), item: '', quantidade: 1 })}>
                <Plus aria-hidden="true" />
                Adicionar item
              </Button>
            </div>
          </div>
        </Section>

        {/* 13. Caixas */}
        <Section icon={<Package className="size-4" />} title="Caixas">
          <div className="flex flex-col gap-3">
            {caixas.map((row) => (
              <div key={row.key} className="grid gap-3 rounded-lg border bg-background p-3 md:grid-cols-12 md:items-end">
                <Field label="Caixa" className="md:col-span-4">
                  <Input
                    value={row.caixa}
                    onChange={(event) =>
                      setCaixas((prev) =>
                        prev.map((item) => (item.key === row.key ? { ...item, caixa: event.target.value } : item)),
                      )
                    }
                    placeholder="Caixa / instrumental"
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Observações" className="md:col-span-5">
                  <Input
                    value={row.observacoes}
                    onChange={(event) =>
                      setCaixas((prev) =>
                        prev.map((item) =>
                          item.key === row.key ? { ...item, observacoes: event.target.value } : item,
                        ),
                      )
                    }
                    placeholder="Observações"
                    className="h-10 bg-card"
                  />
                </Field>
                <Field label="Qtd" className="md:col-span-1">
                  <Input
                    type="number"
                    min={1}
                    value={row.quantidade}
                    onChange={(event) =>
                      setCaixas((prev) =>
                        prev.map((item) =>
                          item.key === row.key
                            ? { ...item, quantidade: Math.max(1, Number(event.target.value) || 1) }
                            : item,
                        ),
                      )
                    }
                    className="h-10 bg-card"
                  />
                </Field>
                <div className="flex md:col-span-2 md:justify-end">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover caixa"
                    onClick={() => removeRow(setCaixas, row.key)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ))}
            <div>
              <Button
                variant="outline"
                onClick={() => addRow(setCaixas, { key: uid(), caixa: '', observacoes: '', quantidade: 1 })}
              >
                <Plus aria-hidden="true" />
                Adicionar caixa
              </Button>
            </div>
          </div>
        </Section>

        {/* 14. Anexos */}
        <Section icon={<FileText className="size-4" />} title="Anexos">
          <p className="text-xs text-muted-foreground">
            Inclua os documentos por categoria. Os arquivos selecionados serão enviados ao salvar/enviar a
            solicitação.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {CATEGORIAS_ANEXO.map((categoria) => {
              const salvos = anexosDaCategoria(categoria)
              const pendentes = anexosPendentes.filter((item) => item.categoria === categoria)
              return (
                <div key={categoria} className="flex flex-col gap-2 rounded-lg border bg-background p-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{categoria}</h3>
                    <input
                      ref={(element) => {
                        fileRefs.current[categoria] = element
                      }}
                      type="file"
                      multiple
                      className="hidden"
                      aria-label={`Incluir anexos em ${categoria}`}
                      onChange={(event) => {
                        addAnexos(categoria, event.target.files)
                        event.target.value = ''
                      }}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => fileRefs.current[categoria]?.click()}
                    >
                      <Plus aria-hidden="true" />
                      Incluir anexos
                    </Button>
                  </div>
                  {salvos.length === 0 && pendentes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Nenhum anexo nesta categoria.</p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {salvos.map((doc) => (
                        <li key={doc.id} className="flex items-center justify-between gap-2 rounded border bg-card px-2.5 py-1.5 text-xs">
                          <span className="truncate" title={doc.nomeOriginal}>
                            {doc.nomeOriginal}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              className="font-medium text-success hover:underline"
                              onClick={() => {
                                setError(null)
                                void abrirArquivoSalvo(doc.id).catch((cause: unknown) =>
                                  setError(cause instanceof Error ? cause.message : 'Não foi possível abrir o arquivo.'),
                                )
                              }}
                            >
                              Abrir
                            </button>
                            {podeExcluirAnexo ? (
                              <button
                                type="button"
                                aria-label={`Remover anexo ${doc.nomeOriginal}`}
                                className="text-destructive hover:opacity-70"
                                onClick={() => void removerAnexoSalvo(doc.id)}
                              >
                                <Trash2 className="size-3.5" aria-hidden="true" />
                              </button>
                            ) : null}
                          </span>
                        </li>
                      ))}
                      {pendentes.map((item) => (
                        <li key={item.key} className="flex items-center justify-between gap-2 rounded border border-dashed bg-card px-2.5 py-1.5 text-xs">
                          <span className="flex min-w-0 items-center gap-1.5" title={item.file.name}>
                            {uploadingAnexoKey === item.key && (
                              <Loader2 className="size-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
                            )}
                            <span className="truncate">
                              {item.file.name}{' '}
                              <span className="text-muted-foreground">
                                ({formatBytes(item.file.size)} ·{' '}
                                {uploadingAnexoKey === item.key ? 'enviando…' : 'a enviar'})
                              </span>
                            </span>
                          </span>
                          <button
                            type="button"
                            aria-label={`Remover ${item.file.name}`}
                            className="shrink-0 text-destructive hover:opacity-70"
                            onClick={() => removeRow(setAnexosPendentes, item.key)}
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </Section>

        {/* Rodapé fixo */}
        <div className="sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-background/95 px-4 py-3 shadow-sm backdrop-blur">
          <p className="text-xs text-muted-foreground">
            {form.possuiOpme === null ? 'OPME: não informado' : form.possuiOpme ? 'OPME: Sim' : 'OPME: Não'}
            {editing ? ' · Editando solicitação existente' : ' · Nova solicitação'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" className="h-10 px-4" onClick={() => navigate('/cirurgias')} disabled={saving !== null}>
              <ArrowLeft aria-hidden="true" />
              Voltar
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 px-4"
              disabled={saving !== null}
              onClick={() => void salvar(true)}
            >
              {saving === 'rascunho' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              {saving === 'rascunho' ? 'Salvando…' : 'Salvar como rascunho'}
            </Button>
            <Button type="submit" className="h-10 px-5" disabled={saving !== null}>
              {saving === 'enviar' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
              {saving === 'enviar' ? 'Enviando…' : 'Enviar'}
            </Button>
          </div>
        </div>
      </form>
    </>
  )
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm md:p-5">
      <h2 className="flex items-center gap-2 font-heading text-base font-semibold text-primary">
        <span className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Field({
  label,
  required,
  children,
  className,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label>
        {label}
        {required ? <span className="ml-0.5 text-destructive">*</span> : null}
      </Label>
      {children}
    </div>
  )
}

