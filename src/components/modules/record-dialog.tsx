import { useState, type FormEvent, type ReactNode } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export type FieldOption = { value: string; label: string }

export type FieldDef = {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'date' | 'number' | 'select' | 'datetime-local' | 'textarea' | 'checkbox'
  required?: boolean
  options?: FieldOption[]
  placeholder?: string
  /** Campo ocupa a linha inteira no grid de 2 colunas. */
  full?: boolean
  step?: string
  min?: string
  disabled?: boolean
  hint?: string
}

export type FormValues = Record<string, string | boolean>

function defaultValue(field: FieldDef, initial: FormValues): string | boolean {
  const raw = initial[field.name]
  if (field.type === 'checkbox') return raw === true || raw === 'true'
  return raw === undefined || raw === null ? '' : String(raw)
}

export function FieldControl({
  field,
  initial = {},
}: {
  field: FieldDef
  initial?: FormValues
}) {
  const id = `field-${field.name}`
  const value = defaultValue(field, initial)

  if (field.type === 'checkbox') {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2 text-sm">
        <input
          id={id}
          name={field.name}
          type="checkbox"
          defaultChecked={Boolean(value)}
          disabled={field.disabled}
          className="size-4 accent-primary"
        />
        <span>{field.label}</span>
      </label>
    )
  }

  return (
    <div className={`flex flex-col gap-1.5 ${field.full ? 'sm:col-span-2' : ''}`}>
      <Label htmlFor={id}>
        {field.label}
        {field.required ? <span className="ml-0.5 text-destructive">*</span> : null}
      </Label>
      {field.type === 'select' ? (
        <select
          id={id}
          name={field.name}
          required={field.required}
          disabled={field.disabled}
          defaultValue={String(value)}
          className="h-10 w-full rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
        >
          {field.required ? (
            <option value="" disabled>
              Selecione…
            </option>
          ) : (
            <option value="">—</option>
          )}
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          id={id}
          name={field.name}
          required={field.required}
          disabled={field.disabled}
          placeholder={field.placeholder}
          defaultValue={String(value)}
          rows={3}
          className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus-visible:border-ring"
        />
      ) : (
        <Input
          id={id}
          name={field.name}
          type={field.type ?? 'text'}
          required={field.required}
          disabled={field.disabled}
          placeholder={field.placeholder}
          defaultValue={String(value)}
          step={field.step ?? (field.type === 'number' ? '0.01' : undefined)}
          min={field.min}
          className="h-10 bg-card"
        />
      )}
      {field.hint ? <p className="text-xs text-muted-foreground">{field.hint}</p> : null}
    </div>
  )
}

/**
 * Formulário padrão de criação/edição: monta os campos em grid de 2 colunas,
 * coleta os valores (string ou boolean) e exibe erro amigável da API.
 */
export function RecordForm({
  fields,
  initial = {},
  onSubmit,
  submitLabel = 'Salvar',
  cancelLabel = 'Cancelar',
  onCancel,
  children,
}: {
  fields: FieldDef[]
  initial?: FormValues
  onSubmit: (values: FormValues) => Promise<void>
  submitLabel?: string
  cancelLabel?: string
  onCancel?: () => void
  children?: ReactNode
}) {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      const values: FormValues = {}
      for (const field of fields) {
        if (field.type === 'checkbox') {
          values[field.name] = form.get(field.name) !== null
        } else {
          values[field.name] = String(form.get(field.name) ?? '')
        }
      }
      await onSubmit(values)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <FieldControl key={field.name} field={field} initial={initial} />
        ))}
      </div>
      {children}
      <div className="flex gap-2">
        {onCancel ? (
          <Button type="button" variant="outline" className="h-11 flex-1 text-sm" onClick={onCancel} disabled={saving}>
            {cancelLabel}
          </Button>
        ) : null}
        <Button type="submit" className="h-11 flex-1 text-sm" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
          {saving ? 'Salvando…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}

/**
 * Exclusão protegida: só aparece dentro do detalhe/edição do registro e exige
 * um segundo passo explícito de confirmação.
 */
export function DangerZone({
  description,
  buttonLabel = 'Excluir registro',
  confirmLabel = 'Confirmar exclusão',
  onDelete,
}: {
  description: string
  buttonLabel?: string
  confirmLabel?: string
  onDelete: () => Promise<void>
}) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    setError(null)
    setBusy(true)
    try {
      await onDelete()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível excluir.')
      setConfirming(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-destructive">
        <Trash2 className="size-4" aria-hidden="true" />
        Zona de perigo
      </h3>
      <p className="text-xs text-muted-foreground">{description}</p>
      {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      {!confirming ? (
        <Button type="button" size="sm" variant="destructive" className="self-start" onClick={() => setConfirming(true)}>
          {buttonLabel}
        </Button>
      ) : (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-background p-2.5">
          <p className="text-sm font-medium text-destructive">Tem certeza? Esta ação não pode ser desfeita.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="destructive" disabled={busy} onClick={() => void handleDelete()}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
              {busy ? 'Excluindo…' : confirmLabel}
            </Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
