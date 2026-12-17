/* Formulario publico — o que o cliente da Benera abre pelo link.
 *
 * Duas pesquisas, mesma logica de blocos: um bloco por tela, com progresso e salvamento
 * a cada resposta. O que muda e a FORMA, nao o mecanismo.
 *
 *  · ENCERRAMENTO: nota por pergunta (escala ao lado do texto) e um bloco final de
 *    feedback geral, sem pergunta — so a caixa aberta.
 *  · ONBOARDING: so texto livre, entao a pergunta tem peso e a area de escrita e alta.
 *
 * Os blocos vem de src/lib/blocos.ts (fonte unica, usada tambem pela previa). Duas
 * copias do mesmo desenho divergem — ja aconteceu com a abertura.
 *
 * Regras que continuam valendo: sem login (o token e a credencial), progresso contando
 * OBRIGATORIAS, NPS em duas fileiras.
 *
 * "NAO SEI / NAO SE APLICA" (16/12): aparece ao lado da escala quando o item permite.
 * E uma resposta VALIDA — conta como respondida e libera o avanco — mas vai sem nota, e
 * por isso nao entra em nenhuma media. Chutar um numero para poder avancar seria pior.
 *
 * SALVAMENTO EM LOTE (16/12, queixa do dono: "o formulario ficava pensando"): antes CADA
 * clique mandava um POST proprio e TRAVAVA o botao Continuar enquanto ele ia e voltava.
 * Em rede de cliente (celular, VPN, Outlook aberto) isso vira 1-3 s de espera por
 * pergunta. Agora as respostas entram numa fila e saem juntas, 500 ms depois da ultima
 * alteracao; o botao nunca espera. So o ENVIO FINAL espera — ali o servidor precisa de
 * tudo para fechar a rodada.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '@/lib/api'
import { Logo as Marca } from '@/components/Logo'
import Abertura, { type Contexto } from '@/components/Abertura'
import { CODIGO_CAIXA_GERAL, montarBlocos } from '@/lib/blocos'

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
  permite_na?: boolean
  rotulo_na?: string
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

const BrandBar = () => (
  <div className="brandbar">
    <Marca altura={22} escuro />
  </div>
)

const Logo = BrandBar

export default function Formulario() {
  const { token } = useParams<{ token: string }>()
  const [dados, setDados] = useState<Carregado | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [passo, setPasso] = useState(0)
  const [valores, setValores] = useState<Record<string, Valor>>({})
  const [salvando, setSalvando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [salvo, setSalvo] = useState(false)
  const [concluido, setConcluido] = useState(false)
  const [comecou, setComecou] = useState(false)
  const [ctx, setCtx] = useState<Contexto>({
    consent_contato: false,
    consent_depoimento: false,
    consent_publicacao: false,
    papel_declarado: '',
  })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!token) return
    let vivo = true
    const carregar = async () => {
      try {
        const r = await api<Carregado>(`/public/jornada/${token}`)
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
        // o que ele ja marcou na abertura volta quando reabre o link
        try {
          const c = await api<Contexto>(`/public/jornada/${token}/contexto`)
          if (!vivo) return
          setCtx({
            consent_contato: !!c.consent_contato,
            consent_depoimento: !!c.consent_depoimento,
            consent_publicacao: !!c.consent_publicacao,
            papel_declarado: c.papel_declarado || r.papel || '',
          })
        } catch {
          setCtx((x) => ({ ...x, papel_declarado: x.papel_declarado || r.papel || '' }))
        }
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

  // ---------------------------------------------------------------- fila de salvamento
  const fila = useRef<Record<string, Valor>>({})
  const timerFila = useRef<ReturnType<typeof setTimeout> | null>(null)

  const enviarFila = useCallback(async (): Promise<boolean> => {
    if (!token) return true
    const lote = fila.current
    fila.current = {}
    const codigos = Object.keys(lote)
    if (!codigos.length) return true
    setSalvando(true)
    try {
      await api(`/public/jornada/${token}`, {
        metodo: 'POST',
        corpo: {
          respostas: codigos.map((codigo) => {
            const v = lote[codigo]
            return {
              codigo,
              // "nao sei / nao se aplica" vai como opcao e SEM escala: o servidor grava a
              // resposta (conta como respondida) e o motor ignora na media.
              valor_escala: v.opcao === 'na' ? null : (v.escala ?? null),
              valor_texto: v.texto ?? '',
              valor_opcao: v.opcao ?? '',
            }
          }),
          finalizar: false,
        },
      })
      setSalvo(true)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setSalvo(false), 1800)
      return true
    } catch {
      // o que nao confirmou volta para a fila e tenta de novo no proximo flush
      for (let i = 0; i < codigos.length; i++) {
        const k = codigos[i]
        if (!fila.current[k]) fila.current[k] = lote[k]
      }
      setErro('Não conseguimos salvar agora — suas respostas continuam aqui, vamos tentar de novo.')
      return false
    } finally {
      setSalvando(false)
    }
  }, [token])

  const enfileirar = useCallback(
    (codigo: string, v: Valor) => {
      fila.current[codigo] = { ...(fila.current[codigo] || {}), ...v }
      if (timerFila.current) clearTimeout(timerFila.current)
      timerFila.current = setTimeout(() => {
        void enviarFila()
      }, 500)
    },
    [enviarFila],
  )

  const set = (codigo: string, v: Valor) => {
    setValores((prev) => ({ ...prev, [codigo]: { ...prev[codigo], ...v } }))
    enfileirar(codigo, v)
  }

  const recarregarItens = useCallback(async () => {
    if (!token) return
    try {
      const r = await api<Carregado>(`/public/jornada/${token}`)
      setDados((d) => (d ? { ...d, itens: r.itens, total_obrigatorias: r.total_obrigatorias } : r))
    } catch {
      /* silencioso */
    }
  }, [token])

  const blocos = useMemo(() => (dados ? montarBlocos(dados.momento, dados.itens) : []), [dados])

  const blocoAtual = blocos[passo]
  const preenchido = (v?: Valor) =>
    !!v && (v.escala !== undefined || (v.texto || '').trim().length > 0 || !!v.opcao)
  const faltamNoBloco = (itens: Item[]) =>
    itens.filter((i) => i.obrigatoria && !preenchido(valores[i.codigo]))

  // "Começar" grava os consentimentos e o papel ANTES da primeira pergunta.
  const comecar = async () => {
    if (!token) return
    if (!ctx.papel_declarado) {
      setErro('Diga qual foi o seu papel no projeto para continuar.')
      return
    }
    setErro(null)
    try {
      await api(`/public/jornada/${token}/contexto`, { metodo: 'POST', corpo: ctx })
    } catch {
      setErro('Não conseguimos registrar suas escolhas agora. Tente novamente.')
      return
    }
    setComecou(true)
    window.scrollTo({ top: 0 })
  }

  const avancar = () => {
    if (!token || !blocoAtual) return
    const faltam = faltamNoBloco(blocoAtual.itens || [])
    if (faltam.length > 0) {
      setErro(
        `Faltam ${faltam.length} ${faltam.length === 1 ? 'resposta' : 'respostas'} obrigatória${
          faltam.length === 1 ? '' : 's'
        } neste bloco.`,
      )
      return
    }
    setErro(null)
    // empurra a fila antes de virar a pagina: se ele avancar rapido, nada se perde
    if (timerFila.current) clearTimeout(timerFila.current)
    void enviarFila()

    if (passo < blocos.length - 1) {
      setPasso(passo + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    void enviarTudo()
  }

  const enviarTudo = async () => {
    if (!token) return
    setEnviando(true)
    setErro(null)
    // fecha a fila antes de pedir o encerramento, senao o servidor fecha sem o ultimo item
    if (timerFila.current) clearTimeout(timerFila.current)
    const ok = await enviarFila()
    if (!ok) {
      setEnviando(false)
      setErro('Não conseguimos enviar. Verifique a conexão e toque em Enviar respostas novamente.')
      return
    }
    try {
      const respostas = Object.entries(valores)
        .filter(([, v]) => preenchido(v))
        .map(([codigo, v]) => ({
          codigo,
          valor_escala: v.opcao === 'na' ? null : (v.escala ?? null),
          valor_texto: v.texto ?? '',
          valor_opcao: v.opcao ?? '',
        }))
      const r = await api<{ finalizado: boolean; faltando: string[] }>(`/public/jornada/${token}`, {
        metodo: 'POST',
        corpo: { respostas, finalizar: true },
      })
      if (r.finalizado) setConcluido(true)
      else
        setErro(
          `Faltam ${r.faltando.length} respostas obrigatórias nas etapas anteriores. Volte e complete.`,
        )
    } catch {
      setErro('Não conseguimos enviar agora. Tente novamente em instantes.')
    } finally {
      setEnviando(false)
    }
  }

  const totalPerguntas = dados?.itens.length || 0
  const minutos = Math.max(2, Math.round(totalPerguntas * 0.35))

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
          <Abertura
            momento={dados?.momento || 'encerramento'}
            projeto={dados?.projeto || ''}
            cliente={dados?.cliente || ''}
            respondente={dados?.respondente || ''}
            totalPerguntas={totalPerguntas}
            totalBlocos={blocos.length}
            minutos={minutos}
            ctx={ctx}
            setCtx={setCtx}
            erro={erro}
            aoComecar={() => void comecar()}
          />
          <div className="foot">© 2026 Benera Consultoria</div>
        </div>
      </div>
    )

  // Sem bloco nao ha o que renderizar: melhor uma tela honesta do que quebrar em branco.
  if (!blocoAtual)
    return (
      <div className="pub">
        <div className="wrap" style={{ paddingTop: 60 }}>
          <Logo />
          <div className="card">
            <h1 style={{ fontSize: 20 }}>Esta pesquisa ainda não tem perguntas</h1>
            <p className="lead" style={{ marginTop: 8 }}>
              O instrumento está sendo montado. Avise a Benera e tente de novo em instantes.
            </p>
          </div>
        </div>
      </div>
    )

  // ---------------------------------------------------------------- perguntas
  const progresso = Math.round((passo / blocos.length) * 100)
  const itensDoBloco = blocoAtual.itens || []
  const obrigNoBloco = itensDoBloco.filter((i) => i.obrigatoria).length
  const okNoBloco = obrigNoBloco - faltamNoBloco(itensDoBloco).length
  const codComentario = `comentario_${passo + 1}`
  const ehUltimo = passo === blocos.length - 1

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
          {blocoAtual.intro && (
            <p className="lead" style={{ fontSize: 12.8, marginTop: 6, color: '#6b7280' }}>
              {blocoAtual.intro}
            </p>
          )}

          {/* bloco de caixa geral: sem pergunta, so o espaco aberto */}
          {blocoAtual.caixa ? (
            <div className="caixageral">
              <textarea
                value={valores[CODIGO_CAIXA_GERAL]?.texto || ''}
                placeholder="Escreva livremente. Pode ser uma sugestão, um incômodo, uma ideia para o próximo projeto — ou nada, se não houver o que acrescentar."
                onChange={(e) =>
                  setValores((p) => ({
                    ...p,
                    [CODIGO_CAIXA_GERAL]: { texto: e.target.value },
                  }))
                }
                onBlur={(e) => enfileirar(CODIGO_CAIXA_GERAL, { texto: e.target.value })}
              />
              <p className="muted small" style={{ marginTop: 8 }}>
                Campo opcional. O que você escrever aqui vai direto para o sócio responsável.
              </p>
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {itensDoBloco.map((item) => {
                const v = valores[item.codigo] || {}
                const comEscala = item.tipo === 'escala5'
                const aberto = dados?.momento === 'abertura'
                return (
                  <div
                    className={
                      (comEscala ? 'q grid5' : 'q') + (aberto && !comEscala ? ' qaberto' : '')
                    }
                    key={item.codigo}
                  >
                    <div className="tx">
                      {item.pergunta}
                      {item.obrigatoria && <span className="req">*</span>}
                      {item.ajuda && <div className="hp">{item.ajuda}</div>}
                    </div>

                    {item.tipo === 'escala5' && (
                      <div className="lado">
                        <div className="esc5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              className={v.escala === n && v.opcao !== 'na' ? 'on' : ''}
                              onClick={() => set(item.codigo, { escala: n, opcao: '' })}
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
                        {item.permite_na && (
                          <button
                            type="button"
                            className={'na' + (v.opcao === 'na' ? ' on' : '')}
                            onClick={() =>
                              set(
                                item.codigo,
                                v.opcao === 'na'
                                  ? { opcao: '' }
                                  : { opcao: 'na', escala: undefined },
                              )
                            }
                          >
                            {item.rotulo_na || 'Não sei / não se aplica'}
                          </button>
                        )}
                      </div>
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
                              onClick={() => {
                                // o NPS esconde/mostra o motivo (q02b): recarrega os itens
                                // para a condicional refletir, sem travar o clique.
                                set(item.codigo, { escala: n })
                                setTimeout(() => void recarregarItens(), 700)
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
                        onBlur={(e) => enfileirar(item.codigo, { texto: e.target.value })}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* comentario livre por bloco: o que nao caberia em nota */}
          {blocoAtual.comentario && (
            <div className="coment">
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#857f76',
                  marginBottom: 6,
                }}
              >
                Quer comentar algo deste bloco? (opcional)
              </div>
              <textarea
                value={valores[codComentario]?.texto || ''}
                placeholder="O que não caberia em nota — um ponto específico, um contexto, uma sugestão."
                onChange={(e) =>
                  setValores((p) => ({ ...p, [codComentario]: { texto: e.target.value } }))
                }
                onBlur={(e) => enfileirar(codComentario, { texto: e.target.value })}
              />
            </div>
          )}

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
            {/* o selo é informativo, nunca bloqueante — some sozinho */}
            {salvando && <span className="saved">salvando…</span>}
            {salvo && !salvando && <span className="saved">✓ salvo</span>}
            {obrigNoBloco > 0 && (
              <span style={{ fontSize: 11.5, color: '#6b7280', marginRight: 4 }}>
                {okNoBloco} de {obrigNoBloco} obrigatórias
              </span>
            )}
            <button className="btn p" onClick={avancar} disabled={enviando}>
              {enviando ? 'Enviando…' : ehUltimo ? 'Enviar respostas' : 'Continuar'}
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
