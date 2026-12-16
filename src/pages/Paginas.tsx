/* Paginas — o que o cliente vai receber, visto antes de mandar.
 *
 * Pedido do dono (16/12): ver as landpages "como um bloco", do jeito que o respondente
 * recebe. Por isso a tela nao e uma lista de itens: e o FORMULARIO de verdade, renderizado
 * dentro de um quadro. Ele rola dentro do quadro e ve a peca inteira sem sair do back-end
 * nem gastar convite.
 *
 * CORRECAO DE 16/12: esta tela tinha a SUA PROPRIA copia da abertura. Quando o dono
 * aprovou a abertura nova no formulario real, a previa continuou mostrando o desenho
 * antigo — ele abriu "Paginas" e viu o layout velho, com um cartao azul que nao existe
 * mais. Copia do mesmo desenho sempre divergindo. Agora a abertura vem do componente
 * compartilhado (components/Abertura), o mesmo do link real: se mudar la, muda aqui.
 */
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import Abertura, { type Contexto } from '@/components/Abertura'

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

// mesmo recorte de blocos do Formulario: por codigo, com intro por bloco
const BLOCOS: Record<string, { titulo: string; intro: string; codigos: string[] }[]> = {
  encerramento: [
    {
      titulo: 'Sobre o resultado',
      intro:
        'Para começar, o que ficou de concreto. Esta é a parte que a Benera olha primeiro — e a que mais muda o próximo projeto.',
      codigos: ['q02', 'q02b', 'q03', 'q04', 'q05'],
    },
    {
      titulo: 'Sobre a entrega',
      intro:
        'Agora as entregas técnicas: escopo, qualidade do material, se o que foi prometido apareceu de fato. Avalie pelo que você viu, não pelo que combinamos.',
      codigos: ['q06', 'q07', 'q08', 'q09'],
    },
    {
      titulo: 'Sobre a condução',
      intro:
        'Aqui é sobre como foi trabalhar com a gente — relação, ritmo, clareza na comunicação. Não é sobre o resultado; é sobre o caminho.',
      codigos: ['q10', 'q11', 'q12', 'q12b', 'q13'],
    },
    {
      titulo: 'Para fechar',
      intro:
        'Uma pergunta aberta e o espaço para o que não caberia em nota. O que você escrever aqui é o que vira ação.',
      codigos: ['q14', 'q15', 'q16'],
    },
  ],
  abertura: [
    {
      titulo: 'Começando',
      intro:
        'Antes de começar, queremos saber o ponto de partida: o que motivou o projeto e o que seria sucesso para você.',
      codigos: ['a01', 'a02', 'a03'],
    },
    {
      titulo: 'O que pode atrapalhar',
      intro:
        'A última parte: o que pode dificultar o caminho. Dizer isso agora é o que evita surpresa depois.',
      codigos: ['a04', 'a05', 'a06'],
    },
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
  // a previa usa o mesmo componente da abertura; aqui ele so mostra, nao grava
  const [ctx, setCtx] = useState<Contexto>({
    consent_contato: false,
    consent_depoimento: false,
    consent_publicacao: false,
    papel_declarado: 'sponsor',
  })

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

  // conta igual ao link real: o item condicional (q02b) so aparece depois que o NPS
  // foi respondido e se a nota for baixa. Contar ele aqui fazia a previa prometer 17
  // perguntas enquanto o cliente recebia 16.
  const visiveisAgora = itens.filter((i) => !i.condicional)
  const obrig = visiveisAgora.filter((i) => i.obrigatoria).length
  const minutos = Math.max(2, Math.round(visiveisAgora.length * 0.35))
  const aberto = momento === 'abertura'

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
                {visiveisAgora.length}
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
          <div className="pub" style={{ minHeight: 0 }}>
            <div className="wrap" style={{ paddingBottom: 30 }}>
              {/* a abertura e a MESMA do link real: componente compartilhado */}
              <Abertura
                momento={momento}
                projeto="Nome do projeto"
                cliente="Nome do cliente"
                respondente="Nome do respondente"
                totalPerguntas={visiveisAgora.length}
                totalBlocos={blocos.length}
                minutos={minutos}
                ctx={ctx}
                setCtx={setCtx}
                previo
              />

              {/* amostra dos blocos: o primeiro aberto, os outros em resumo */}
              {blocos.map((b, idx) => (
                <div className="card" key={b.titulo} style={{ marginTop: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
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
                  <p style={{ fontSize: 12.5, color: '#6b7280', marginBottom: 6 }}>{b.intro}</p>

                  {idx === 0 ? (
                    b.itens.map((it) => {
                      const comEscala = it.tipo === 'escala5'
                      return (
                        <div
                          className={
                            (comEscala ? 'q grid5' : 'q') + (aberto && !comEscala ? ' qaberto' : '')
                          }
                          key={it.codigo}
                        >
                          <div className="tx">
                            {it.pergunta}
                            {it.obrigatoria && <span className="req">*</span>}
                            {it.ajuda && <div className="hp">{it.ajuda}</div>}
                          </div>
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

                          {comEscala && (
                            <div className="lado">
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
                            </div>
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
                      )
                    })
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
                © 2026 Benera Consultoria · Pesquisa de {aberto ? 'abertura' : 'encerramento'}
              </div>
            </div>
          </div>
        </div>
      )}

      <p className="muted small" style={{ marginTop: 14 }}>
        A prévia mostra a abertura inteira e o bloco 1 por completo; os demais ficam em resumo. No
        link real, o cliente vê um bloco por tela, com progresso e salvamento a cada resposta.
      </p>
    </>
  )
}
