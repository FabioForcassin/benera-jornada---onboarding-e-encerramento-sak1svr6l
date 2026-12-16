/* Formulario publico — o que o cliente da Benera abre pelo link.
 *
 * Decisoes de desenho (16/12):
 *  · SEM login. O respondente e C-level de cliente e nao cria conta: o token do
 *    link e a credencial.
 *  · Autosave POR ITEM, nao por bloco. Gravar so ao avancar perdia o que a pessoa
 *    respondeu no bloco atual se ela fechasse a aba no meio.
 *  · Progresso conta OBRIGATORIAS, nao "de N". Com item opcional no bloco, "0 de 4"
 *    nunca fechava e o respondente achava que faltava algo.
 *  · NPS em duas fileiras de 6 e 5: 11 alvos numa linha ficam abaixo do toque minimo.
 *  · Motivo da nota aparece so para quem deu ate 8 — quem esta satisfeito nao perde tempo.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'

interface Item {
  codigo: string
  pergunta: string
  ajuda: string
  tipo: 'escala5' | 'escala10' | 'texto' | 'opcao' | 'sim_nao'
  dimensao: string
  opcoes: string
  rotulo_1: string
  rotulo_5: string
  obrigatoria: boolean
  invertida: boolean
  ordem: number
}

interface Carregado {
  momento: 'abertura' | 'encerramento'
  project_key: string
  projeto: string
  cliente: string
  respondente: string
  papel: string
  ja_respondido: boolean
  itens: Item[]
  respostas: Record<string, { escala: number | null; texto: string; opcao: string }>
  total_obrigatorias: number
  faltam_obrigatorias: number
  versao: number
}

type Valor = { escala?: number; texto?: string; opcao?: string }

// Blocos por CODIGO, nao por dimensao: agrupar por dimensao jogava as duas abertas
// no primeiro bloco (a dimensao 'aberto' e uma so). Um item que nao caiba em nenhum
// bloco cai no ultimo — nunca desaparece.
const BLOCOS: { titulo: string; nota: string; codigos: string[] }[] = [
  {
    titulo: 'Sobre o resultado',
    nota: '',
    codigos: ['q02', 'q02b', 'q03', 'q04', 'q05'],
  },
  {
    titulo: 'Sobre a entrega',
    nota: '',
    codigos: ['q06', 'q07', 'q08', 'q09'],
  },
  {
    titulo: 'Sobre a condução',
    nota: 'Aqui queremos saber como foi trabalhar com a gente — não como foi o resultado.',
    codigos: ['q10', 'q11', 'q12', 'q12b', 'q13'],
  },
  {
    titulo: 'Para fechar',
    nota: 'O que você escrever aqui é o que muda o próximo projeto.',
    codigos: ['q14', 'q15', 'q16'],
  },
]

const ABERTURA: { titulo: string; nota: string; codigos: string[] }[] = [
  { titulo: 'Começando', nota: '', codigos: ['a01', 'a02', 'a03'] },
  { titulo: 'O que pode atrapalhar', nota: '', codigos: ['a04', 'a05', 'a06'] },
]

const BrandBar = () => (
  <div className="brandbar">
    <img
      src="https://benera-central-f167d.goskip.app/assets/logo-branco-B4mDqt_z.png"
      alt="Benera"
      style={{ height: 19, width: 'auto' }}
    />
    <div>
      <small style={{ marginTop: 2 }}>Remuneração &amp; Desenho Organizacional</small>
    </div>
  </div>
)

// o formulario chama a marca em varios estados; um nome so mantem o JSX curto
const Logo = BrandBar

export default function Formulario() {
  const { token } = useParams<{ token: string }>()
  const [dados, setDados] = useState<Carregado | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [passo, setPasso] = useState(0)
  const [valores, setValores] = useState<Record<string, Valor>>({})
  const [salvando, setSalvando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [comecou, setComecou] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!token) return
    let vivo = true
    const carregar = async () => {
      try {
        const r = (await pb.send(`/public/jornada/${token}`, { method: 'GET' })) as Carregado
        if (!vivo) return
        setDados(r)
        const v: Record<string, Valor> = {}
        for (const [cod, resp] of Object.entries(r.respostas || {})) {
          v[cod] = {
            escala: resp.escala ?? undefined,
            texto: resp.texto || undefined,
            opcao: resp.opcao || undefined,
          }
        }
        setValores(v)
        if (r.ja_respondido) setConcluido(true)
      } catch {
        if (vivo) setErro('Este link não está mais disponível. Peça um novo à Benera.')
      } finally {
        if (vivo) setCarregando(false)
      }
    }
    void carregar()
    return () => {
      vivo = false
    }
  }, [token])

  // Salva UM item assim que ele muda. E o autosave real: fechar a aba no meio do
  // bloco nao perde nada.
  const gravar = useCallback(
    async (codigo: string, v: Valor) => {
      if (!token) return
      setSalvando(true)
      try {
        await pb.send(`/public/jornada/${token}`, {
          method: 'POST',
          body: {
            respostas: [
              {
                codigo,
                valor_escala: v.escala ?? null,
                valor_texto: v.texto ?? '',
                valor_opcao: v.opcao ?? '',
              },
            ],
            finalizar: false,
          },
        })
        setSalvo(true)
        if (timer.current) clearTimeout(timer.current)
        timer.current = setTimeout(() => setSalvo(false), 1800)
      } catch {
        setErro('Não conseguimos salvar agora. Sua resposta pode não ter sido gravada.')
      } finally {
        setSalvando(false)
      }
    },
    [token],
  )

  // reflete na tela na hora e grava em seguida (a tela nunca espera a rede)
  const set = (codigo: string, v: Valor) => {
    setValores((prev) => ({ ...prev, [codigo]: { ...prev[codigo], ...v } }))
    void gravar(codigo, { ...valores[codigo], ...v })
  }
  // o motivo da nota (q02b) so existe depois que o NPS foi dado e se ele for <= 8:
  // por isso o item pode aparecer DEPOIS de um POST. Recarrega quando muda o NPS.
  const recarregarItens = useCallback(async () => {
    if (!token) return
    try {
      const r = (await pb.send(`/public/jornada/${token}`, { method: 'GET' })) as Carregado
      setDados((d) => (d ? { ...d, itens: r.itens, total_obrigatorias: r.total_obrigatorias } : r))
    } catch {
      /* silencioso: o item aparece no proximo avanco */
    }
  }, [token])

  const blocos = useMemo(() => {
    if (!dados) return []
    const base = dados.momento === 'abertura' ? ABERTURA : BLOCOS
    const usados = new Set<string>()
    const out = base.map((b) => {
      const itens = dados.itens.filter((i) => b.codigos.includes(i.codigo))
      itens.forEach((i) => usados.add(i.codigo))
      return { ...b, itens }
    })
    const restantes = dados.itens.filter((i) => !usados.has(i.codigo))
    if (restantes.length) {
      if (out.length) out[out.length - 1].itens.push(...restantes)
      else out.push({ titulo: 'Perguntas', nota: '', codigos: [], itens: restantes })
    }
    return out.filter((b) => b.itens.length > 0)
  }, [dados])

  const blocoAtual = blocos[passo]
  const respondidas = (itens: Item[]) => itens.filter((i) => preenchido(valores[i.codigo])).length
  const preenchido = (v?: Valor) =>
    !!v && (v.escala !== undefined || (v.texto || '').trim().length > 0 || !!v.opcao)

  const faltamNoBloco = (itens: Item[]) =>
    itens.filter((i) => i.obrigatoria && !preenchido(valores[i.codigo]))

  const avancar = async () => {
    if (!token || !blocoAtual) return
    const faltam = faltamNoBloco(blocoAtual.itens)
    if (faltam.length > 0) {
      setErro(
        `Faltam ${faltam.length} ${faltam.length === 1 ? 'resposta' : 'respostas'} obrigatória${
          faltam.length === 1 ? '' : 's'
        } neste bloco.`,
      )
      return
    }
    setErro(null)
    if (passo < blocos.length - 1) {
      setPasso(passo + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    // ultimo bloco: manda tudo e finaliza
    setSalvando(true)
    try {
      const respostas = Object.entries(valores)
        .filter(([, v]) => preenchido(v))
        .map(([codigo, v]) => ({
          codigo,
          valor_escala: v.escala ?? null,
          valor_texto: v.texto ?? '',
          valor_opcao: v.opcao ?? '',
        }))
      const r = (await pb.send(`/public/jornada/${token}`, {
        method: 'POST',
        body: { respostas, finalizar: true },
      })) as { finalizado: boolean; faltando: string[] }
      if (r.finalizado) setConcluido(true)
      else
        setErro(
          `Faltam ${r.faltando.length} respostas obrigatórias nas etapas anteriores. Volte e complete.`,
        )
    } catch {
      setErro('Não conseguimos enviar agora. Tente novamente em instantes.')
    } finally {
      setSalvando(false)
    }
  }

  // ---------------------------------------------------------------- estados
  if (carregando)
    return (
      <div className="pub">
        <div className="wrap" style={{ paddingTop: 80 }}>
          <Logo />
          <div className="card" style={{ textAlign: 'center', padding: 50 }}>
            <p className="lead">Abrindo a pesquisa…</p>
          </div>
        </div>
      </div>
    )

  if (erro && !dados)
    return (
      <div className="pub">
        <div className="wrap" style={{ paddingTop: 80 }}>
          <Logo />
          <div className="card">
            <h1 style={{ fontSize: 20 }}>Link indisponível</h1>
            <p className="lead" style={{ marginTop: 8 }}>
              {erro}
            </p>
          </div>
        </div>
      </div>
    )

  if (concluido)
    return (
      <div className="pub">
        <div className="wrap" style={{ paddingTop: 60 }}>
          <Logo />
          <div className="card" style={{ textAlign: 'center', padding: '48px 32px' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>✓</div>
            <h1 style={{ fontSize: 23 }}>Respostas registradas</h1>
            <p className="lead" style={{ marginTop: 10, maxWidth: '44ch', marginInline: 'auto' }}>
              Obrigado pelo tempo. O que você apontou vai direto para o sócio responsável — e o que
              não funcionou volta como ação, não como mais um número.
            </p>
            <p className="lead" style={{ marginTop: 18, fontSize: 12.5, color: '#857f76' }}>
              {dados?.projeto} · {dados?.cliente}
            </p>
          </div>
          <div className="foot">© 2026 Benera Consultoria</div>
        </div>
      </div>
    )

  // ---------------------------------------------------------------- abertura
  if (!comecou)
    return (
      <div className="pub">
        <div className="wrap">
          <Logo />
          <div className="card">
            <div className="kicker">
              {dados?.momento === 'abertura' ? 'Abertura de projeto' : 'Encerramento de projeto'}
            </div>
            <h1 style={{ marginTop: 10 }}>{dados?.projeto || 'Seu projeto com a Benera'}</h1>
            <p className="lead" style={{ marginTop: 5, fontSize: 13, color: '#6b7280' }}>
              {dados?.respondente ? `${dados.respondente} · ` : ''}
              {dados?.cliente}
            </p>

            <p className="lead" style={{ marginTop: 20 }}>
              {dados?.momento === 'abertura'
                ? `${dados?.itens.length} perguntas rápidas, antes de começarmos. Levam cerca de 3 minutos. O que você declarar aqui é a régua do que vamos entregar — no fim, é isso que a gente vai comparar.`
                : `${dados?.itens.length} perguntas em ${blocos.length} blocos, cerca de 4 minutos. Não existe resposta certa — o que você apontar aqui é o que muda o próximo projeto.`}
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3,1fr)',
                gap: 10,
                marginTop: 22,
              }}
            >
              {[
                ['~4 min', 'de tempo'],
                [String(blocos.length), 'blocos'],
                ['salva', 'ao responder'],
              ].map(([v, l]) => (
                <div
                  key={l}
                  style={{
                    padding: '13px 14px',
                    borderRadius: 10,
                    background: '#f4f2ec',
                    border: '1px solid #e6e3da',
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{v}</div>
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>{l}</div>
                </div>
              ))}
            </div>

            <div
              style={{
                marginTop: 18,
                padding: 15,
                borderRadius: 10,
                background: '#f0f7ff',
                border: '1px solid #c7ddf2',
              }}
            >
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#0c4a6e',
                  marginBottom: 5,
                }}
              >
                Quem lê o que você escrever
              </div>
              <p style={{ fontSize: 12.5, color: '#0c4a6e', lineHeight: 1.55, margin: 0 }}>
                O sócio responsável pela Benera. A resposta é identificada — não é anônima — porque
                é assim que conseguimos voltar e tratar o que não funcionou. Se você apontar algo
                crítico, o sócio entra em contato em até 48 horas.
              </p>
            </div>

            <button
              onClick={() => setComecou(true)}
              className="btn p"
              style={{ width: '100%', height: 46, marginTop: 22, fontSize: 14.5 }}
            >
              Começar
            </button>
          </div>
          <div className="foot">© 2026 Benera Consultoria</div>
        </div>
      </div>
    )

  // ---------------------------------------------------------------- perguntas
  const progresso = Math.round((passo / blocos.length) * 100)
  const obrigNoBloco = blocoAtual.itens.filter((i) => i.obrigatoria).length
  const okNoBloco = obrigNoBloco - faltamNoBloco(blocoAtual.itens).length

  return (
    <div className="pub">
      <div className="wrap">
        <Logo />

        <div className="prog">
          <div className="lb">
            <b>
              Bloco {passo + 1} de {blocos.length} · {blocoAtual.titulo}
            </b>
            <span>{progresso}%</span>
          </div>
          <div className="tr">
            <div className="fl" style={{ width: `${Math.max(4, progresso)}%` }} />
          </div>
        </div>

        <div className="card">
          <h2 style={{ fontSize: 19, color: '#0f172a' }}>{blocoAtual.titulo}</h2>
          {blocoAtual.nota && (
            <p className="lead" style={{ fontSize: 12.5, marginTop: 5, color: '#6b7280' }}>
              {blocoAtual.nota}
            </p>
          )}

          <div style={{ marginTop: 8 }}>
            {blocoAtual.itens.map((item) => {
              const v = valores[item.codigo] || {}
              return (
                <div className="q" key={item.codigo}>
                  <div className="tx">
                    {item.pergunta}
                    {item.obrigatoria && <span className="req">*</span>}
                  </div>
                  {item.ajuda && <div className="hp">{item.ajuda}</div>}

                  {item.tipo === 'escala5' && (
                    <>
                      <div className="esc5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={v.escala === n ? 'on' : ''}
                            onClick={() => set(item.codigo, { escala: n })}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      {(item.rotulo_1 || item.rotulo_5) && (
                        <div className="rot">
                          <span>{item.rotulo_1}</span>
                          <span>{item.rotulo_5}</span>
                        </div>
                      )}
                    </>
                  )}

                  {item.tipo === 'escala10' && (
                    <>
                      <div className="esc10">
                        {Array.from({ length: 11 }, (_, n) => (
                          <button
                            key={n}
                            type="button"
                            className={
                              (v.escala === n ? 'on ' : '') +
                              (n <= 6 ? 'detr' : n >= 9 ? 'prom' : '')
                            }
                            onClick={async () => {
                              set(item.codigo, { escala: n })
                              // O motivo da nota (q02b) pode passar a existir agora. Recarregar
                              // so DEPOIS de a gravacao terminar: disparar junto era corrida e
                              // o item nao aparecia.
                              await gravar(item.codigo, { escala: n })
                              setValores((prev) => ({ ...prev, [item.codigo]: { escala: n } }))
                              await recarregarItens()
                            }}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <div className="rot">
                        <span>{item.rotulo_1 || 'Jamais recomendaria'}</span>
                        <span>{item.rotulo_5 || 'Recomendaria com certeza'}</span>
                      </div>
                    </>
                  )}

                  {item.tipo === 'opcao' && (
                    <div className="opts">
                      {(item.opcoes || '')
                        .split('|')
                        .filter(Boolean)
                        .map((o) => (
                          <button
                            key={o}
                            type="button"
                            className={v.opcao === o ? 'on' : ''}
                            onClick={() => set(item.codigo, { opcao: o })}
                          >
                            {o}
                          </button>
                        ))}
                    </div>
                  )}

                  {item.tipo === 'texto' && (
                    <textarea
                      value={v.texto || ''}
                      placeholder="Escreva aqui…"
                      onChange={(e) =>
                        setValores((p) => ({ ...p, [item.codigo]: { texto: e.target.value } }))
                      }
                      onBlur={(e) => void gravar(item.codigo, { texto: e.target.value })}
                    />
                  )}
                </div>
              )
            })}
          </div>

          {erro && (
            <div
              className="aviso crit"
              style={{ marginTop: 14, background: '#fce6e2', color: '#b3271a', border: 0 }}
            >
              {erro}
            </div>
          )}

          <div className="nav">
            {passo > 0 && (
              <button className="btn" onClick={() => setPasso(passo - 1)}>
                Voltar
              </button>
            )}
            <span className="sp" />
            {salvando && <span className="saved">salvando…</span>}
            {salvo && !salvando && <span className="saved">✓ salvo</span>}
            <span style={{ fontSize: 11.5, color: '#6b7280', marginRight: 4 }}>
              {okNoBloco} de {obrigNoBloco} obrigatórias
            </span>
            <button className="btn p" onClick={() => void avancar()} disabled={salvando}>
              {passo === blocos.length - 1 ? 'Enviar respostas' : 'Continuar'}
            </button>
          </div>
        </div>

        <div className="foot">
          © 2026 Benera Consultoria · Pesquisa de{' '}
          {dados?.momento === 'abertura' ? 'abertura' : 'encerramento'} · v{dados?.versao}
        </div>
      </div>
    </div>
  )
}
