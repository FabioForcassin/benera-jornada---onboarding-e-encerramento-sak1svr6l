/* Cliente HTTP do back-end.
 *
 * Por que nao usar pb.send aqui: o SDK guarda o token no authStore e o `send` depende
 * desse estado interno. Quando ele diverge do que esta no localStorage (login em outra
 * aba, refresh de token, re-render), a chamada simplesmente nao sai — e a tela fica em
 * "Carregando" para sempre, sem erro no console. Ja aconteceu em 16/12.
 *
 * Aqui a credencial e lida do localStorage a cada chamada e as rotas sao URLs absolutas
 * do backend. Deterministico: ou responde, ou lanca um erro que a tela mostra.
 */
const BASE = import.meta.env.VITE_POCKETBASE_URL as string

export const token = (): string => {
  try {
    const raw = localStorage.getItem('pocketbase_auth')
    if (!raw) return ''
    return (JSON.parse(raw) as { token?: string }).token || ''
  } catch {
    return ''
  }
}

export async function api<T>(
  rota: string,
  opcoes: { metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; corpo?: unknown; ms?: number } = {},
): Promise<T> {
  const { metodo = 'GET', corpo, ms = 20000 } = opcoes
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const resp = await fetch(BASE + rota, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        ...(token() ? { Authorization: token() } : {}),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: ctrl.signal,
    })
    const texto = await resp.text()
    if (!resp.ok) {
      let msg = texto
      try {
        const j = JSON.parse(texto) as { message?: string }
        msg = j.message || texto
      } catch {
        /* corpo nao era JSON */
      }
      throw new Error(msg || `HTTP ${resp.status}`)
    }
    return (texto ? JSON.parse(texto) : {}) as T
  } finally {
    clearTimeout(timer)
  }
}
