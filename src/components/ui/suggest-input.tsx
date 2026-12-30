import { useEffect, useMemo, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type SuggestOption = {
  value: string
  label: string
  description?: string
}

type SuggestInputProps = {
  id?: string
  name?: string
  value: string
  onValueChange: (value: string) => void
  suggestions: Array<string | SuggestOption>
  onSelect?: (option: SuggestOption) => void
  placeholder?: string
  className?: string
  inputClassName?: string
  disabled?: boolean
  required?: boolean
  /** Destaca a primeira sugestão como "Usado pela última vez" (histórico da API). */
  highlightLastUsed?: boolean
  ariaLabel?: string
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/**
 * Campo de texto com sugestões: ao clicar/focar mostra as opções e ao digitar
 * filtra sem diferenciar acentos ou maiúsculas. A primeira opção do histórico
 * ganha o selo "Usado pela última vez".
 */
export function SuggestInput({
  id,
  name,
  value,
  onValueChange,
  suggestions,
  onSelect,
  placeholder,
  className,
  inputClassName,
  disabled,
  required,
  highlightLastUsed = true,
  ariaLabel,
}: SuggestInputProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const containerRef = useRef<HTMLDivElement>(null)

  const options = useMemo<SuggestOption[]>(
    () => suggestions.map((item) => (typeof item === 'string' ? { value: item, label: item } : item)),
    [suggestions],
  )

  const filtered = useMemo(() => {
    const query = normalize(value)
    if (!query) return options.slice(0, 30)
    return options
      .filter(
        (option) =>
          normalize(option.label).includes(query) ||
          normalize(option.value).includes(query) ||
          normalize(option.description ?? '').includes(query),
      )
      .slice(0, 30)
  }, [options, value])

  const lastUsed = options[0]?.value

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  function pick(option: SuggestOption) {
    setOpen(false)
    setActive(-1)
    if (onSelect) onSelect(option)
    else onValueChange(option.label)
  }

  const showList = open && !disabled && filtered.length > 0

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <Input
        id={id}
        name={name}
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={showList}
        aria-autocomplete="list"
        className={cn('h-10 bg-card', inputClassName)}
        onChange={(event) => {
          onValueChange(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
            setActive((current) => Math.min(filtered.length - 1, current + 1))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((current) => Math.max(0, current - 1))
          } else if (event.key === 'Enter' && showList && active >= 0 && filtered[active]) {
            event.preventDefault()
            pick(filtered[active])
          } else if (event.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      {showList ? (
        <ul
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1 max-h-60 w-full min-w-56 overflow-auto rounded-lg border bg-popover p-1 text-sm shadow-lg"
        >
          {filtered.map((option, index) => (
            <li key={`${option.value}-${index}`} role="option" aria-selected={index === active}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(option)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors',
                  index === active ? 'bg-muted' : 'hover:bg-muted',
                )}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{option.label}</span>
                  {option.description ? (
                    <span className="truncate text-xs text-muted-foreground">{option.description}</span>
                  ) : null}
                </span>
                {highlightLastUsed && option.value === lastUsed ? (
                  <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground">
                    Usado pela última vez
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
