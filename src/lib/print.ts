/**
 * Impressão/PDF a partir de um documento HTML em memória.
 * Usa um iframe oculto isolado: o CSS de impressão fica dentro do próprio HTML
 * (A4 paisagem/retrato, tabelas com quebra de palavra), sem depender do layout
 * da página nem do CSS global da aplicação.
 */
export function printHtml(html: string): void {
  const existing = document.getElementById('mm-print-frame')
  if (existing) existing.remove()

  const iframe = document.createElement('iframe')
  iframe.id = 'mm-print-frame'
  iframe.setAttribute('aria-hidden', 'true')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  iframe.style.visibility = 'hidden'
  document.body.appendChild(iframe)

  const win = iframe.contentWindow
  const doc = win?.document
  if (!win || !doc) {
    iframe.remove()
    return
  }

  let printed = false
  const trigger = () => {
    if (printed) return
    printed = true
    try {
      win.focus()
      win.print()
    } finally {
      window.setTimeout(() => iframe.remove(), 60_000)
    }
  }

  doc.open()
  doc.write(html)
  doc.close()

  if (doc.readyState === 'complete') {
    window.setTimeout(trigger, 80)
  } else {
    iframe.addEventListener('load', () => window.setTimeout(trigger, 80), { once: true })
    window.setTimeout(trigger, 600)
  }
}
