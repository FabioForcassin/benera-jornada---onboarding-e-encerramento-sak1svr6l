/* Formulario publico — o que o cliente da Benera abre pelo link.
 *
 * Revisao de 16/12 (inputs do dono):
 *  · Abertura com SO o logo — sai o "Remuneração & Desenho Organizacional" do topo.
 *  · Introducao antes das perguntas: por que a pesquisa existe, quantos blocos, quanto tempo.
 *  · TRES CONSENTIMENTOS marcados ali: contato, depoimento formal, uso de comentario em
 *    site/redes. Gravam no convite ao clicar "Comecar" (nunca entra na conta do BSE).
 *  · Aviso de confidencialidade: a resposta E identificada, nao e anonima — dito com
 *    clareza, sem letra miuda.
 *  · O PAPEL no projeto e escolhido aqui, nao perguntado: quem chega ja sabe o que foi.
 *  · Cada bloco abre com um texto que contextualiza; a escala fica AO LADO da pergunta
 *    (1..5 na mesma linha), porque marcar 5 perguntas virando o olho de bloco em bloco
 *    e lento.
 *  · Todo bloco tem espaco para comentario livre, e o fecho tem uma pergunta aberta.
 *
 * Decisoes que continuam valendo: sem login (o token e a credencial), autosave POR ITEM,
 * progresso contando OBRIGATORIAS, NPS em duas fileiras.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '@/lib/api'
import { Logo as Marca } from '@/components/Logo'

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

interface Contexto {
  consent_contato: boolean
  consent_depoimento: boolean
  consent_publicacao: boolean
  papel_declarado: string
}

type Valor = { escala?: number; texto?: string; opcao?: string }

/* Blocos por CODIGO, nao por dimensao: agrupar por dimensao jogava as duas abertas no
 * primeiro bloco (a dimensao 'aberto' e uma so). Item que nao caiba em nenhum bloco cai
 * no ultimo — nunca desaparece. O `intro` e o texto que abre o bloco; `comentario` diz se
 * o bloco ganha a caixa de comentario livre no fim. */
const BLOCOS: { titulo: string; intro: string; comentario: boolean; codigos: string[] }[] = [
  {
    titulo: 'Sobre o resultado',
    intro:
      'Para começar, o que ficou de concreto. Esta é a parte que a Benera olha primeiro — e a que mais muda o próximo projeto.',
    comentario: true,
    codigos: ['q02', 'q02b', 'q03', 'q04', 'q05'],
  },
  {
    titulo: 'Sobre a entrega',
    intro:
      'Agora as entregas técnicas: escopo, qualidade do material, se o que foi prometido apareceu de fato. Avalie pelo que você viu, não pelo que combinamos.',
    comentario: true,
    codigos: ['q06', 'q07', 'q08', 'q09'],
  },
  {
    titulo: 'Sobre a condução',
    intro:
      'Aqui é sobre como foi trabalhar com a gente — relação, ritmo, clareza na comunicação. Não é sobre o resultado; é sobre o caminho.',
    comentario: true,
    codigos: ['q10', 'q11', 'q12', 'q12b', 'q13'],
  },
  {
    titulo: 'Para fechar',
    intro:
      'Uma pergunta aberta e o espaço para o que não caberia em nota. O que você escrever aqui é o que vira ação.',
    comentario: true,
    codigos: ['q14', 'q15', 'q16'],
  },
]

const ABERTURA: { titulo: string; intro: string; comentario: boolean; codigos: string[] }[] = [
  {
    titulo: 'Começando',
    intro:
      'Antes de começar, queremos saber o ponto de partida: o que motivou o projeto e o que seria sucesso para você.',
    comentario: true,
    codigos: ['a01', 'a02', 'a03'],
  },
  {
    titulo: 'O que pode atrapalhar',
    intro:
      'A última parte: o que pode dificultar o caminho. Dizer isso agora é o que evita surpresa depois.',
    comentario: true,
    codigos: ['a04', 'a05', 'a06'],
  },
]

const PAPEIS: { v: string; l: string }[] = [
  { v: 'sponsor', l: 'Patrocinador do projeto' },
  { v: 'gestor', l: 'Gestor envolvido' },
  { v: 'usuario', l: 'Usuário das entregas' },
]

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

  const gravar = useCallback(
    async (codigo: string, v: Valor) => {
      if (!token) return
      setSalvando(true)
      try {
        await api(`/public/jornada/${token}`, {
          metodo: 'POST',
          corpo: {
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

  const set = (codigo: string, v: Valor) => {
    setValores((prev) => ({ ...prev, [codigo]: { ...prev[codigo], ...v } }))
    void gravar(codigo, { ...valores[codigo], ...v })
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
      else
        out.push({
          titulo: 'Perguntas',
          intro: '',
          comentario: true,
          codigos: [],
          itens: restantes,
        })
    }
    return out.filter((b) => b.itens.length > 0)
  }, [dados])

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
  const totalPerguntas = dados?.itens.length || 0
  const minutos = Math.max(2, Math.round(totalPerguntas * 0.35))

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
                ? 'Esta pesquisa é o ponto de partida do seu projeto. O que você apontar aqui é a régua do que vamos entregar — e no encerramento voltamos a estas mesmas perguntas para comparar o que foi prometido com o que foi percebido.'
                : 'Esta pesquisa é importante para a Benera. É com ela que continuamos evoluindo nossos produtos e serviços e entendemos, de verdade, como foi a sua experiência ao longo do projeto.'}
            </p>
            <p className="lead" style={{ marginTop: 12 }}>
              São <b>{totalPerguntas} perguntas</b> em <b>{blocos.length} blocos</b>, e você vai
              gastar cerca de <b>{minutos} minutos</b>. Não existe resposta certa: o que você
              apontar é o que muda o próximo projeto. Cada bloco salva sozinho — se precisar parar,
              volta pelo mesmo link e continua de onde estava.
            </p>

            {/* --- confidencialidade: dito na cara, nao em letra miuda */}
            <div
              style={{
                marginTop: 20,
                padding: '15px 16px',
                borderRadius: 12,
                background: '#faf8f2',
                border: '1px solid #e8e2d2',
              }}
            >
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#8a6a2a',
                  marginBottom: 6,
                }}
              >
                Confidencial — e identificada
              </div>
              <p style={{ fontSize: 12.5, color: '#4b4234', lineHeight: 1.6, margin: 0 }}>
                Esta pesquisa <b>não é anônima</b>. Suas respostas são identificadas e compõem o
                banco de dados da Benera, com o seu nome, para que a gente possa voltar e tratar o
                que não funcionou.
              </p>
              <p style={{ fontSize: 12.5, color: '#4b4234', lineHeight: 1.6, margin: '9px 0 0' }}>
                O que você escrever é tratado como informação confidencial: fica restrito ao sócio
                responsável e não é publicado, citado ou usado em site, redes sociais ou material
                comercial <b>a menos que você autorize abaixo</b>. Você pode responder sem autorizar
                nada — e sua resposta vale do mesmo jeito.
              </p>
            </div>

            {/* --- tres consentimentos */}
            <div style={{ marginTop: 20 }}>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#6b7280',
                  marginBottom: 10,
                }}
              >
                Autorizações (marque o que você quiser)
              </div>
              {[
                {
                  k: 'consent_contato' as const,
                  t: 'Pode entrar em contato comigo',
                  d: 'Para esclarecer ou aprofundar algum ponto deste feedback.',
                },
                {
                  k: 'consent_depoimento' as const,
                  t: 'Toparia fazer um depoimento formal',
                  d: 'Um relato mais estruturado sobre o projeto, com seu nome e sua empresa.',
                },
                {
                  k: 'consent_publicacao' as const,
                  t: 'Autorizo usar meus comentários no site e nas redes da Benera',
                  d: 'Trechos da sua avaliação, publicados com identificação.',
                },
              ].map((o) => (
                <label
                  key={o.k}
                  style={{
                    display: 'flex',
                    gap: 11,
                    padding: '11px 13px',
                    borderRadius: 10,
                    border: ctx[o.k] ? '1px solid #14713f' : '1px solid #e0ddd4',
                    background: ctx[o.k] ? '#f2f9f5' : '#fff',
                    marginBottom: 8,
                    cursor: 'pointer',
                    alignItems: 'flex-start',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={ctx[o.k]}
                    onChange={(e) => setCtx((c) => ({ ...c, [o.k]: e.target.checked }))}
                    style={{ width: 17, height: 17, marginTop: 1, accentColor: '#14713f' }}
                  />
                  <span>
                    <span
                      style={{
                        display: 'block',
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: '#111827',
                      }}
                    >
                      {o.t}
                    </span>
                    <span
                      style={{ display: 'block', fontSize: 12, color: '#6b7280', marginTop: 1 }}
                    >
                      {o.d}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {/* --- papel declarado */}
            <div style={{ marginTop: 20 }}>
              <div
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: '#6b7280',
                  marginBottom: 8,
                }}
              >
                Qual foi o seu papel no projeto? <span style={{ color: '#c02617' }}>*</span>
              </div>
              <div style={{ display: 'grid', gap: 7 }}>
                {PAPEIS.map((p) => (
                  <button
                    key={p.v}
                    type="button"
                    onClick={() => setCtx((c) => ({ ...c, papel_declarado: p.v }))}
                    style={{
                      textAlign: 'left',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border:
                        ctx.papel_declarado === p.v ? '1px solid #0f172a' : '1px solid #d5d1c6',
                      background: ctx.papel_declarado === p.v ? '#0f172a' : '#fff',
                      color: ctx.papel_declarado === p.v ? '#fff' : '#374151',
                      fontSize: 13.5,
                      fontWeight: ctx.papel_declarado === p.v ? 600 : 400,
                    }}
                  >
                    {p.l}
                  </button>
                ))}
              </div>
            </div>

            {erro && (
              <div
                className="aviso crit"
                style={{ marginTop: 16, background: '#fce6e2', color: '#b3271a', border: 0 }}
              >
                {erro}
              </div>
            )}

            <button
              onClick={() => void comecar()}
              className="btn p"
              style={{ width: '100%', height: 46, marginTop: 22, fontSize: 14.5 }}
            >
              Começar
            </button>
            <p style={{ fontSize: 11, color: '#9a948a', marginTop: 10, textAlign: 'center' }}>
              Ao clicar em começar, suas escolhas acima são registradas junto com a pesquisa.
            </p>
          </div>
          <div className="foot">© 2026 Benera Consultoria</div>
        </div>
      </div>
    )

  // ---------------------------------------------------------------- perguntas
  const progresso = Math.round((passo / blocos.length) * 100)
  const obrigNoBloco = blocoAtual.itens.filter((i) => i.obrigatoria).length
  const okNoBloco = obrigNoBloco - faltamNoBloco(blocoAtual.itens).length
  const codComentario = `comentario_${passo + 1}`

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

          <div style={{ marginTop: 8 }}>
            {blocoAtual.itens.map((item) => {
              const v = valores[item.codigo] || {}
              const comEscala = item.tipo === 'escala5'
              const abertura = dados?.momento === 'abertura'
              return (
                <div
                  className={
                    (comEscala ? 'q grid5' : 'q') + (abertura && !comEscala ? ' qaberto' : '')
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
                            onClick={async () => {
                              set(item.codigo, { escala: n })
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
                onBlur={(e) => void gravar(codComentario, { texto: e.target.value })}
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
