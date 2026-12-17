/* Instrumento — as perguntas, editáveis pelo dono.
 *
 * O instrumento vai evoluir: por isso a pergunta mora no banco, não no código. Aqui ele
 * edita redação/escala/obrigatoriedade, INCLUI pergunta nova, EXCLUI e reordena — nas
 * duas pesquisas (abertura e encerramento).
 *
 * AGRUPADO POR BLOCO (16/12): a lista repete a mesma divisão que o respondente vê, com
 * título e texto de abertura de cada bloco. Sem isso ele editava sem saber onde a
 * pergunta cai — e pergunta nova ia sempre para o último bloco sem aviso.
 *
 * O CÓDIGO (q02, a01) nunca é digitado: o servidor gera o próximo livre. É a âncora da
 * pontuação — a resposta é gravada por código, então código inventado quebraria a conta
 * de rodadas antigas.
 *
 * TRAVA DE HISTÓRICO, em duas camadas:
 *  · editar a redação de item já respondido: o servidor recusa e oferece "assumir";
 *  · excluir item já respondido: não apaga, desativa — sai da pesquisa daqui pra frente
 *    sem mudar o BSE que o dono já leu. Dá para reativar.
 */
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { baseDe } from '@/lib/blocos'

interface Item {
  id: string
  codigo: string
  momento: 'abertura' | 'encerramento'
  pergunta: string
  ajuda: string
  dimensao: string
  tipo: string
  opcoes: string
  rotulo_1: string
  rotulo_5: string
  papel_alvo: string
  condicional: string
  ordem: number
  obrigatoria: boolean
  invertida: boolean
  permite_na?: boolean
  rotulo_na?: string
  ativa: boolean
}

const DIMS: Record<string, string> = {
  valor: 'Valor',
  tecnica: 'Técnica',
  conducao: 'Condução',
  prazo: 'Prazo',
  nps: 'NPS',
  contexto: 'Contexto',
  aberto: 'Aberta',
}

const TIPOS: Record<string, string> = {
  escala5: 'Escala 1–5',
  escala10: 'Escala 0–10 (NPS)',
  texto: 'Texto livre',
  opcao: 'Opções',
  sim_nao: 'Sim / Não',
}

/** Formulário de uma pergunta: serve para incluir e para editar. */
function Campos({
  v,
  set,
  codigo,
}: {
  v: Partial<Item>
  set: (p: Partial<Item>) => void
  codigo?: string
}) {
  return (
    <>
      <label className="f">
        <span>Pergunta {codigo ? `(${codigo})` : ''}</span>
        <textarea
          value={v.pergunta || ''}
          onChange={(e) => set({ pergunta: e.target.value })}
          placeholder="O que você quer perguntar?"
        />
      </label>
      <label className="f">
        <span>Ajuda — o texto pequeno embaixo (opcional)</span>
        <input value={v.ajuda || ''} onChange={(e) => set({ ajuda: e.target.value })} />
      </label>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
        <label className="f">
          <span>Como a pessoa responde</span>
          <select value={v.tipo || 'texto'} onChange={(e) => set({ tipo: e.target.value })}>
            {Object.entries(TIPOS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          <span>Entra em qual conta</span>
          <select
            value={v.dimensao || 'aberto'}
            onChange={(e) => set({ dimensao: e.target.value })}
          >
            {Object.entries(DIMS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          <span>Quem vê</span>
          <select value={v.papel_alvo || ''} onChange={(e) => set({ papel_alvo: e.target.value })}>
            <option value="">Todos</option>
            <option value="sponsor">Só patrocinador</option>
            <option value="gestor">Só gestor</option>
            <option value="usuario">Só usuário</option>
          </select>
        </label>
      </div>

      {v.tipo === 'opcao' && (
        <label className="f">
          <span>Opções, separadas por | (barra vertical)</span>
          <input
            value={v.opcoes || ''}
            onChange={(e) => set({ opcoes: e.target.value })}
            placeholder="Sim, com certeza|Provavelmente sim|Não"
          />
        </label>
      )}

      {v.tipo === 'escala5' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
          <label className="f">
            <span>Rótulo da ponta 1</span>
            <input value={v.rotulo_1 || ''} onChange={(e) => set({ rotulo_1: e.target.value })} />
          </label>
          <label className="f">
            <span>Rótulo da ponta 5</span>
            <input value={v.rotulo_5 || ''} onChange={(e) => set({ rotulo_5: e.target.value })} />
          </label>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 10 }}>
        <label className="f">
          <span>Aparece só em certa condição (opcional)</span>
          <input
            value={v.condicional || ''}
            onChange={(e) => set({ condicional: e.target.value })}
            placeholder="ex.: nps<=8"
          />
        </label>
        <label
          className="f"
          style={{ display: 'flex', alignItems: 'center', gap: 9, marginTop: 22 }}
        >
          <input
            type="checkbox"
            checked={!!v.obrigatoria}
            onChange={(e) => set({ obrigatoria: e.target.checked })}
            style={{ width: 16, height: 16 }}
          />
          <span style={{ margin: 0 }}>Resposta obrigatória</span>
        </label>
      </div>

      {(v.tipo === 'escala5' || v.tipo === 'escala10') && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <label className="f" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <input
              type="checkbox"
              checked={!!v.permite_na}
              onChange={(e) => set({ permite_na: e.target.checked })}
              style={{ width: 16, height: 16 }}
            />
            <span style={{ margin: 0 }}>Oferece "não sei / não se aplica"</span>
          </label>
          <label className="f">
            <span>Texto desse botão</span>
            <input
              value={v.rotulo_na || ''}
              placeholder="Não sei / não se aplica"
              onChange={(e) => set({ rotulo_na: e.target.value })}
            />
          </label>
        </div>
      )}
    </>
  )
}

export default function Instrumento() {
  const [itens, setItens] = useState<Item[]>([])
  const [momento, setMomento] = useState<'encerramento' | 'abertura'>('encerramento')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [editando, setEditando] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState<Partial<Item>>({})
  const [incluindo, setIncluindo] = useState(false)
  const [novo, setNovo] = useState<Partial<Item>>({ tipo: 'texto', dimensao: 'aberto' })
  const [confirmando, setConfirmando] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    try {
      const r = await api<{ itens: Item[] }>('/backend/v1/jornada/instrumento')
      setItens(r.itens || [])
    } catch {
      setErro('Não foi possível carregar o instrumento.')
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const salvar = async (codigo: string, confirmar = false) => {
    setErro('')
    setOk('')
    try {
      await api(`/backend/v1/jornada/instrumento/${codigo}`, {
        metodo: 'PATCH',
        corpo: { ...rascunho, confirmar_historico: confirmar },
      })
      setEditando(null)
      setRascunho({})
      setOk(`${codigo} salvo.`)
      await carregar()
    } catch (e) {
      const msg = String((e as Error)?.message || '')
      if (msg.includes('resposta') || msg.includes('históric') || msg.includes('historic')) {
        setErro(
          'Este item já tem respostas. Mudar a redação quebra a comparação com o passado — confirme abaixo se quiser assumir.',
        )
      } else {
        setErro('Não foi possível salvar: ' + msg)
      }
    }
  }

  const incluir = async () => {
    setErro('')
    setOk('')
    if (!(novo.pergunta || '').trim()) {
      setErro('Escreva a pergunta antes de incluir.')
      return
    }
    try {
      const r = await api<{ codigo: string }>('/backend/v1/jornada/instrumento', {
        metodo: 'POST',
        corpo: { ...novo, momento },
      })
      setIncluindo(false)
      setNovo({ tipo: 'texto', dimensao: 'aberto' })
      setOk(`Pergunta incluída como ${r.codigo}.`)
      await carregar()
    } catch (e) {
      setErro('Não foi possível incluir: ' + (e as Error).message)
    }
  }

  const excluir = async (codigo: string) => {
    setErro('')
    setOk('')
    setConfirmando(null)
    try {
      const r = await api<{ desativado: boolean; mensagem?: string }>(
        `/backend/v1/jornada/instrumento/${codigo}`,
        { metodo: 'DELETE' },
      )
      setOk(r.desativado ? r.mensagem || `${codigo} desativado.` : `${codigo} excluído.`)
      await carregar()
    } catch (e) {
      setErro('Não foi possível excluir: ' + (e as Error).message)
    }
  }

  const reativar = async (codigo: string) => {
    try {
      await api(`/backend/v1/jornada/instrumento/${codigo}/reativar`, { metodo: 'POST', corpo: {} })
      setOk(`${codigo} voltou para a pesquisa.`)
      await carregar()
    } catch (e) {
      setErro('Não foi possível reativar: ' + (e as Error).message)
    }
  }

  const mover = async (codigo: string, direcao: 'sobe' | 'desce') => {
    try {
      await api(`/backend/v1/jornada/instrumento/${codigo}/mover`, {
        metodo: 'POST',
        corpo: { direcao },
      })
      await carregar()
    } catch (e) {
      setErro('Não foi possível mover: ' + (e as Error).message)
    }
  }

  const doMomento = itens.filter((i) => i.momento === momento)
  const ativas = doMomento.filter((i) => i.ativa)
  const inativas = doMomento.filter((i) => !i.ativa)

  // agrupa por BLOCO na ordem em que o respondente vê. Pergunta nova, que ainda não tem
  // bloco, aparece numa faixa própria no fim — some nunca.
  const grupos = (() => {
    const base = baseDe(momento)
    const usados = new Set<string>()
    const out = base.map((b, idx) => {
      const meus = ativas.filter((i) => b.codigos.includes(i.codigo))
      meus.forEach((i) => usados.add(i.codigo))
      return {
        chave: b.titulo + idx,
        numero: idx + 1,
        titulo: b.titulo,
        intro: b.intro,
        caixa: !!b.caixa,
        itens: meus,
      }
    })
    const soltos = ativas.filter((i) => !usados.has(i.codigo))
    if (soltos.length) {
      out.push({
        chave: 'soltos',
        numero: base.length + 1,
        titulo: 'Ainda sem bloco',
        intro: 'Perguntas novas caem no último bloco da pesquisa. Aqui você vê quais são.',
        caixa: false,
        itens: soltos,
      })
    }
    return out.filter((g) => g.caixa || g.itens.length > 0)
  })()

  return (
    <>
      <div className="ph">
        <div>
          <h1>Instrumento</h1>
          <p>
            As perguntas que o cliente responde, agrupadas pelos mesmos blocos que ele vê. Editar
            aqui muda a pesquisa de verdade, sem código novo.
          </p>
        </div>
        <span className="sp" />
        <button className="btn p" onClick={() => setIncluindo(!incluindo)}>
          {incluindo ? 'Fechar' : 'Incluir pergunta'}
        </button>
      </div>

      <div className="tabs">
        <button
          className={momento === 'encerramento' ? 'on' : ''}
          onClick={() => setMomento('encerramento')}
        >
          Encerramento ({itens.filter((i) => i.momento === 'encerramento' && i.ativa).length})
        </button>
        <button
          className={momento === 'abertura' ? 'on' : ''}
          onClick={() => setMomento('abertura')}
        >
          Onboarding ({itens.filter((i) => i.momento === 'abertura' && i.ativa).length})
        </button>
      </div>

      {erro && (
        <div className="aviso crit" style={{ marginBottom: 14 }}>
          {erro}
        </div>
      )}
      {ok && (
        <div className="aviso ok" style={{ marginBottom: 14 }}>
          {ok}
        </div>
      )}

      {incluindo && (
        <div className="card" style={{ marginBottom: 14, borderColor: 'var(--accent)' }}>
          <h2>Nova pergunta em {momento === 'abertura' ? 'Onboarding' : 'Encerramento'}</h2>
          <p className="sub">
            O código é gerado automaticamente e a pergunta entra no fim da lista — no último bloco.
            Depois você pode reordenar.
          </p>
          <Campos v={novo} set={(p) => setNovo((x) => ({ ...x, ...p }))} />
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <button className="btn p" onClick={() => void incluir()}>
              Incluir
            </button>
            <button
              className="btn g"
              onClick={() => {
                setIncluindo(false)
                setNovo({ tipo: 'texto', dimensao: 'aberto' })
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 46 }}>Ord.</th>
              <th style={{ width: 46 }}>Cód.</th>
              <th>Pergunta</th>
              <th style={{ width: 92 }}>Dimensão</th>
              <th style={{ width: 86 }}>Resposta</th>
              <th style={{ width: 92 }}>Quem vê</th>
              <th style={{ width: 68 }}>Obrig.</th>
              <th style={{ width: 132 }} />
            </tr>
          </thead>
          <tbody>
            {grupos.map((g) => (
              <>
                {/* MARCAÇÃO DE BLOCO: repete o título e a intro do bloco exatamente como
                    o respondente vê. Se divergir, ele edita no escuro. */}
                <tr key={'bl-' + g.chave}>
                  <td colSpan={8} className="faixabloco">
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 9 }}>
                      <span className="etq">Bloco {g.numero}</span>
                      <b>{g.titulo}</b>
                      {g.caixa && <span className="chip">caixa aberta, sem pergunta</span>}
                      <span className="muted small" style={{ marginLeft: 'auto' }}>
                        {g.itens.length} pergunta{g.itens.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    {g.intro && (
                      <div className="muted small" style={{ marginTop: 3 }}>
                        {g.intro}
                      </div>
                    )}
                  </td>
                </tr>
                {g.itens.map((i) => (
                  <ItemRow
                    key={i.id}
                    i={i}
                    editando={editando === i.codigo}
                    rascunho={rascunho}
                    setRascunho={setRascunho}
                    aoEditar={() => {
                      setEditando(editando === i.codigo ? null : i.codigo)
                      setRascunho({})
                    }}
                    aoSalvar={(conf) => void salvar(i.codigo, conf)}
                    aoExcluir={() => setConfirmando(i.codigo)}
                    confirmando={confirmando === i.codigo}
                    aoConfirmar={() => void excluir(i.codigo)}
                    aoCancelarConfirmacao={() => setConfirmando(null)}
                    aoMover={(d) => void mover(i.codigo, d)}
                    erroTemResposta={erro.includes('já tem respostas')}
                  />
                ))}
              </>
            ))}
            {ativas.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">
                  Nenhuma pergunta ativa nesta pesquisa.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {inativas.length > 0 && (
        <div className="card" style={{ marginTop: 14 }}>
          <h2>Fora da pesquisa</h2>
          <p className="sub">
            Estas perguntas já foram respondidas em alguma rodada. Ficaram registradas para não
            alterar as notas já calculadas — pode voltar com elas quando quiser.
          </p>
          {inativas.map((i) => (
            <div
              key={i.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 0',
                borderTop: '1px solid var(--line)',
              }}
            >
              <span className="num muted small" style={{ width: 40 }}>
                {i.codigo}
              </span>
              <span style={{ flex: 1, fontSize: 13 }}>{i.pergunta}</span>
              <button className="btn s" onClick={() => void reativar(i.codigo)}>
                Voltar para a pesquisa
              </button>
            </div>
          ))}
        </div>
      )}

      <p className="muted small" style={{ marginTop: 14 }}>
        O onboarding é a régua do que foi prometido; o encerramento é o que foi percebido. É a
        comparação dos dois que dá sentido ao número.
      </p>
    </>
  )
}

function ItemRow({
  i,
  editando,
  rascunho,
  setRascunho,
  aoEditar,
  aoSalvar,
  aoExcluir,
  confirmando,
  aoConfirmar,
  aoCancelarConfirmacao,
  aoMover,
  erroTemResposta,
}: {
  i: Item
  editando: boolean
  rascunho: Partial<Item>
  setRascunho: (f: (p: Partial<Item>) => Partial<Item>) => void
  aoEditar: () => void
  aoSalvar: (confirmar: boolean) => void
  aoExcluir: () => void
  confirmando: boolean
  aoConfirmar: () => void
  aoCancelarConfirmacao: () => void
  aoMover: (d: 'sobe' | 'desce') => void
  erroTemResposta: boolean
}) {
  return (
    <>
      <tr>
        <td>
          <div style={{ display: 'flex', gap: 2 }}>
            <button className="btn s g" title="Subir" onClick={() => aoMover('sobe')}>
              ↑
            </button>
            <button className="btn s g" title="Descer" onClick={() => aoMover('desce')}>
              ↓
            </button>
          </div>
        </td>
        <td className="num muted">{i.codigo}</td>
        <td>
          <b style={{ fontSize: 13 }}>{i.pergunta}</b>
          {i.ajuda && <div className="muted small">{i.ajuda}</div>}
          {i.condicional && (
            <span className="chip warn" style={{ marginTop: 5 }}>
              aparece se {i.condicional}
            </span>
          )}
          {i.permite_na && (
            <span className="chip" style={{ marginTop: 5, marginLeft: 5 }}>
              oferece "não sei"
            </span>
          )}
        </td>
        <td>
          <span className="chip">{DIMS[i.dimensao] || i.dimensao}</span>
        </td>
        <td className="muted small">{TIPOS[i.tipo] || i.tipo}</td>
        <td className="muted small">
          {!i.papel_alvo ? 'todos' : i.papel_alvo === 'sponsor' ? 'patrocinador' : i.papel_alvo}
        </td>
        <td>
          {i.obrigatoria ? (
            <span className="chip or">sim</span>
          ) : (
            <span className="muted small">não</span>
          )}
        </td>
        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
          <button className="btn s" onClick={aoEditar}>
            {editando ? 'Fechar' : 'Editar'}
          </button>{' '}
          <button className="btn s g" onClick={aoExcluir} title="Excluir esta pergunta">
            ✕
          </button>
        </td>
      </tr>

      {confirmando && (
        <tr>
          <td />
          <td colSpan={7} style={{ paddingBottom: 14 }}>
            <div className="aviso warn">
              <b>Excluir {i.codigo}?</b> Se esta pergunta já foi respondida em alguma rodada, ela
              não é apagada: sai da pesquisa e o registro fica, para não mudar as notas já
              calculadas.
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button className="btn p s" onClick={aoConfirmar}>
                  Sim, excluir
                </button>
                <button className="btn g s" onClick={aoCancelarConfirmacao}>
                  Cancelar
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}

      {editando && (
        <tr>
          <td />
          <td colSpan={7} style={{ paddingBottom: 18 }}>
            <Campos
              v={{ ...i, ...rascunho }}
              set={(p) => setRascunho((r) => ({ ...r, ...p }))}
              codigo={i.codigo}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <button className="btn p s" onClick={() => aoSalvar(false)}>
                Salvar
              </button>
              {erroTemResposta && (
                <button className="btn s" onClick={() => aoSalvar(true)}>
                  Assumir e salvar mesmo assim
                </button>
              )}
              <button className="btn g s" onClick={aoEditar}>
                Cancelar
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
