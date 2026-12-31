/** Regras de validação/leitura de anexos no FRONT (espelham a API). */

/** ~8 MB de arquivo (base64 tem ~33% de overhead; a API aceita até 11 MB em base64). */
export const MAX_ANEXO_BYTES = 8_000_000

const ALLOWED_EXT = new Set([
  'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'tif', 'tiff', 'heic', 'heif',
  'csv', 'xlsx', 'xls', 'doc', 'docx', 'odt', 'ods', 'odp', 'ppt', 'pptx', 'txt',
  'mp4', 'webm', 'mp3', 'zip',
])

export function extensaoArquivo(nome: string): string {
  const index = nome.lastIndexOf('.')
  if (index <= 0 || index === nome.length - 1) return ''
  return nome.slice(index + 1).toLowerCase()
}

export function validarAnexo(file: File): string | null {
  if (!file || file.size === 0) return 'Arquivo vazio.'
  const ext = extensaoArquivo(file.name)
  if (!ALLOWED_EXT.has(ext)) return `Extensão não permitida (.${ext || '?'}).`
  if (file.size > MAX_ANEXO_BYTES) return 'Arquivo muito grande (máx. 8 MB por arquivo).'
  return null
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(new Error('falha ao ler o arquivo'))
    reader.readAsDataURL(file)
  })
}
