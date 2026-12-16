/* Paginas — o que o cliente vai receber, visto antes de mandar.
 *
 * Pedido do dono (16/12): ver as landpages "como um bloco", do jeito que o respondente
 * recebe. Por isso a tela nao e uma lista de itens: e o FORMULARIO de verdade, renderizado
 * dentro de um quadro, com os controles desligados. Ele rola dentro do quadro e ve a peca
 * inteira sem sair do back-end nem gastar convite.
 *
 * Escolhe o momento (onboarding / encerramento) e o papel (patrocinador / gestor / usuario),
 * porque a pagina muda com os dois: patrocinador ve investimento e profundidade, gestor nao.
 */
import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { api } from '@/lib/api'

interface Item {
  codigo: string
  pergunta: string
  ajuda: string
  tipo: string
  dimensao: string
  opcoes: string
  rotulo_1: string
  rotulo_5: string
  obrigatoria: boolean
  condicional: string
  ordem: number
}

const BLOCOS: Record<string, { titulo: string; nota: string; codigos: string[] }[]> = {
  encerramento: [
    { titulo: 'Sobre o resultado', nota: '', codigos: ['q02', 'q02b', 'q03', 'q04', 'q05'] },
    { titulo: 'Sobre a entrega', nota: '', codigos: ['q06', 'q07', 'q08', 'q09'] },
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
  ],
  abertura: [
    { titulo: 'Começando', nota: '', codigos: ['a01', 'a02', 'a03'] },
    { titulo: 'O que pode atrapalhar', nota: '', codigos: ['a04', 'a05', 'a06'] },
  ],
}

const PAPEIS = [
  ['sponsor', 'Patrocinador'],
  ['gestor', 'Gestor'],
  ['usuario', 'Usuário da entrega'],
] as const

export default function Paginas() {
  const [momento, setMomento] = useState<'encerramento' | 'abertura'>('encerramento')
  const [papel, setPapel] = useState<'sponsor' | 'gestor' | 'usuario'>('sponsor')
  const [itens, setItens] = useState<Item[]>([])
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const r = await api<{ itens: Item[] }>(`/backend/v1/jornada/previa/${momento}/${papel}`)
      setItens(r.itens || [])
    } catch {
      setItens([])
    } finally {
      setCarregando(false)
    }
  }, [momento, papel])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const blocos = (BLOCOS[momento] || [])
    .map((b) => ({ ...b, itens: itens.filter((i) => b.codigos.includes(i.codigo)) }))
    .filter((b) => b.itens.length > 0)
  const semBloco = itens.filter((i) => !blocos.some((b) => b.codigos.includes(i.codigo)))
  if (semBloco.length && blocos.length) blocos[blocos.length - 1].itens.push(...semBloco)

  const obrig = itens.filter((i) => i.obrigatoria && !i.condicional).length

  return (
    <>
      <div className="ph">
        <div>
          <h1>Páginas</h1>
          <p>
            A página que o cliente abre, do jeito que ele recebe. Não cria rodada e não gasta
            convite: é só a peça na tela, para você aprovar antes de mandar.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className="f" style={{ margin: 0, minWidth: 200 }}>
            <span>Qual pesquisa</span>
            <select value={momento} onChange={(e) => setMomento(e.target.value as 'encerramento')}>
              <option value="encerramento">Encerramento</option>
              <option value="abertura">Onboarding</option>
            </select>
          </label>
          <label className="f" style={{ margin: 0, minWidth: 200 }}>
            <span>Para qual respondente</span>
            <select
              value={papel}
              onChange={(e) => setPapel(e.target.value as 'sponsor' | 'gestor' | 'usuario')}
            >
              {PAPEIS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <div style={{ display: 'flex', gap: 20, paddingBottom: 3 }}>
            <div>
              <div style={{ fontSize: 20, fontWeight: 600 }} className="num">
                {itens.length}
              </div>
              <div className="muted small">perguntas</div>
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 600 }} className="num">
                {obrig}
              </div>
              <div className="muted small">obrigatórias</div>
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 600 }} className="num">
                {blocos.length}
              </div>
              <div className="muted small">blocos</div>
            </div>
          </div>
        </div>
      </div>

      {carregando ? (
        <div className="empty">
          <p>Montando a página…</p>
        </div>
      ) : (
        <div className="previa">
          {/* a peca, dentro de um quadro: rola aqui dentro sem sair do back-end */}
          <div className="pub" style={{ minHeight: 0 }}>
            <div className="wrap" style={{ paddingBottom: 30 }}>
              <div className="brandbar">
                <span className="mark">B</span>
                <div>
                  <b>Benera</b>
                  <small>Remuneração &amp; Desenho Organizacional</small>
                </div>
              </div>

              <div className="card">
                <div className="kicker">
                  {momento === 'abertura'
                    ? 'Abertura de projeto'
                    : 'PESQUISA - ENCERRAMENTO DO PROJETO'}
                </div>
                <h1 style={{ marginTop: 10, fontSize: 23 }}>
                  {momento === 'abertura' ? 'Nome do projeto' : 'Nome do projeto'}
                </h1>
                <p className="lead" style={{ marginTop: 4, fontSize: 12.5, color: '#6b7280' }}>
                  Nome do respondente · Nome do cliente
                </p>
                <p className="lead" style={{ marginTop: 16, fontSize: 13 }}>
                  {momento === 'abertura'
                    ? `${itens.length} perguntas rápidas, antes de começarmos. Levam cerca de 3 minutos. O que você declarar aqui é a régua do que vamos entregar — no fim, é isso que a gente vai comparar.`
                    : `${itens.length} perguntas em ${blocos.length} blocos, cerca de 4 minutos. Não existe resposta certa — o que você apontar aqui é o que muda o próximo projeto.`}
                </p>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3,1fr)',
                    gap: 10,
                    marginTop: 18,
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
                        padding: '11px 12px',
                        borderRadius: 10,
                        background: '#f4f2ec',
                        border: '1px solid #e6e3da',
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{v}</div>
                      <div style={{ fontSize: 10.5, color: '#6b7280' }}>{l}</div>
                    </div>
                  ))}
                </div>
                <div
                  style={{
                    marginTop: 16,
                    padding: 13,
                    borderRadius: 10,
                    background: '#f0f7ff',
                    border: '1px solid #c7ddf2',
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: '#0c4a6e',
                      marginBottom: 4,
                    }}
                  >
                    Quem lê o que você escrever
                  </div>
                  <p style={{ fontSize: 12, color: '#0c4a6e', lineHeight: 1.55, margin: 0 }}>
                    O sócio responsável pela Benera. A resposta é identificada — não é anônima —
                    porque é assim que conseguimos voltar e tratar o que não funcionou.
                  </p>
                </div>
                <div
                  className="btn p"
                  style={{
                    width: '100%',
                    height: 42,
                    marginTop: 18,
                    opacity: 0.55,
                    cursor: 'default',
                  }}
                >
                  Começar
                </div>
              </div>

              {/* amostra dos blocos: o primeiro aberto, os outros em resumo */}
              {blocos.map((b, idx) => (
                <div className="card" key={b.titulo} style={{ marginTop: 14 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'baseline',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: '#b98a3e',
                      }}
                    >
                      Bloco {idx + 1}
                    </span>
                    <h2 style={{ fontSize: 16 }}>{b.titulo}</h2>
                  </div>
                  {b.nota && (
                    <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{b.nota}</p>
                  )}

                  {idx === 0 ? (
                    b.itens.map((it) => (
                      <div className="q" key={it.codigo}>
                        <div className="tx">
                          {it.pergunta}
                          {it.obrigatoria && <span className="req">*</span>}
                        </div>
                        {it.ajuda && <div className="hp">{it.ajuda}</div>}
                        {it.condicional && (
                          <div
                            style={{
                              display: 'inline-block',
                              marginTop: 6,
                              fontSize: 10.5,
                              background: '#fbf0d2',
                              color: '#805600',
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontWeight: 600,
                            }}
                          >
                            aparece só se {it.condicional}
                          </div>
                        )}

                        {it.tipo === 'escala5' && (
                          <>
                            <div className="esc5">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button key={n} style={{ cursor: 'default' }}>
                                  {n}
                                </button>
                              ))}
                            </div>
                            {(it.rotulo_1 || it.rotulo_5) && (
                              <div className="rot">
                                <span>{it.rotulo_1}</span>
                                <span>{it.rotulo_5}</span>
                              </div>
                            )}
                          </>
                        )}
                        {it.tipo === 'escala10' && (
                          <>
                            <div className="esc10">
                              {Array.from({ length: 11 }, (_, n) => (
                                <button key={n} style={{ cursor: 'default' }}>
                                  {n}
                                </button>
                              ))}
                            </div>
                            <div className="rot">
                              <span>{it.rotulo_1 || 'Jamais recomendaria'}</span>
                              <span>{it.rotulo_5 || 'Recomendaria com certeza'}</span>
                            </div>
                          </>
                        )}
                        {it.tipo === 'opcao' && (
                          <div className="opts">
                            {(it.opcoes || '')
                              .split('|')
                              .filter(Boolean)
                              .map((o) => (
                                <button key={o} style={{ cursor: 'default' }}>
                                  {o}
                                </button>
                              ))}
                          </div>
                        )}
                        {it.tipo === 'texto' && (
                          <textarea
                            placeholder="Escreva aqui…"
                            readOnly
                            style={{ cursor: 'default' }}
                          />
                        )}
                      </div>
                    ))
                  ) : (
                    <ul
                      style={{
                        margin: '6px 0 0',
                        paddingLeft: 18,
                        color: '#4b5563',
                        fontSize: 12.5,
                      }}
                    >
                      {b.itens.map((it) => (
                        <li key={it.codigo} style={{ marginBottom: 3 }}>
                          {it.pergunta}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}

              <div className="foot">
                © 2026 Benera Consultoria · Pesquisa de{' '}
                {momento === 'abertura' ? 'abertura' : 'encerramento'}
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="muted small" style={{ marginTop: 14 }}>
        A prévia mostra o bloco 1 aberto e os demais em resumo. No link real, o cliente vê um bloco
        por tela, com progresso e salvamento a cada resposta.
      </p>
    </>
  )
}
