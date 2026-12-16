/* Instrumento — as perguntas, editáveis pelo dono.
 *
 * O instrumento vai evoluir: por isso a pergunta mora no banco, não no código. Aqui ele
 * ajusta redação, escala, obrigatoriedade e a condição de aparecer.
 *
 * TRAVA DE HISTÓRICO: mudar a redação de um item que já foi respondido quebra a
 * comparação com o passado — a resposta antiga continua com o mesmo código, mas o texto
 * que a pessoa leu era outro. O servidor recusa e explica; para assumir, é preciso
 * confirmar.
 */
import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'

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

export default function Instrumento() {
  const [itens, setItens] = useState<Item[]>([])
  const [momento, setMomento] = useState<'encerramento' | 'abertura'>('encerramento')
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState('')
  const [editando, setEditando] = useState<string | null>(null)
  const [rascunho, setRascunho] = useState<Partial<Item>>({})

  const carregar = useCallback(async () => {
    try {
      const r = (await pb.send('/backend/v1/jornada/instrumento', { method: 'GET' })) as {
        itens: Item[]
      }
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
      await pb.send(`/backend/v1/jornada/instrumento/${codigo}`, {
        method: 'PATCH',
        body: { ...rascunho, confirmar_historico: confirmar },
      })
      setEditando(null)
      setRascunho({})
      setOk('Item atualizado.')
      await carregar()
    } catch (e) {
      const msg = String((e as { message?: string })?.message || '')
      if (msg.includes('resposta') || msg.includes('histórico') || msg.includes('historico')) {
        setErro(
          'Este item já tem respostas. Mudar a redação quebra a comparação com o passado. Se quiser assumir, confirme no botão abaixo.',
        )
      } else {
        setErro('Não foi possível salvar este item.')
      }
    }
  }

  const doMomento = itens.filter((i) => i.momento === momento)

  return (
    <>
      <div className="ph">
        <div>
          <h1>Instrumento</h1>
          <p>
            As perguntas que o cliente responde. Mudar aqui muda a pesquisa de verdade — sem
            precisar de código novo. O código do item (q02, a01) é a âncora da pontuação: ele nunca
            muda, só o texto.
          </p>
        </div>
      </div>

      <div className="tabs">
        <button
          className={momento === 'encerramento' ? 'on' : ''}
          onClick={() => setMomento('encerramento')}
        >
          Encerramento ({itens.filter((i) => i.momento === 'encerramento').length})
        </button>
        <button
          className={momento === 'abertura' ? 'on' : ''}
          onClick={() => setMomento('abertura')}
        >
          Onboarding ({itens.filter((i) => i.momento === 'abertura').length})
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

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="t">
          <thead>
            <tr>
              <th style={{ width: 52 }}>Cód.</th>
              <th>Pergunta</th>
              <th style={{ width: 96 }}>Dimensão</th>
              <th style={{ width: 84 }}>Escala</th>
              <th style={{ width: 96 }}>Quem vê</th>
              <th style={{ width: 78 }}>Obrig.</th>
              <th style={{ width: 60 }} />
            </tr>
          </thead>
          <tbody>
            {doMomento.map((i) => (
              <>
                <tr key={i.id}>
                  <td className="num muted">{i.codigo}</td>
                  <td>
                    <b style={{ fontSize: 13 }}>{i.pergunta}</b>
                    {i.ajuda && <div className="muted small">{i.ajuda}</div>}
                    {i.condicional && (
                      <span className="chip warn" style={{ marginTop: 5 }}>
                        aparece se {i.condicional}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="chip">{DIMS[i.dimensao] || i.dimensao}</span>
                  </td>
                  <td className="muted small">
                    {i.tipo === 'escala5'
                      ? '1–5'
                      : i.tipo === 'escala10'
                        ? '0–10'
                        : i.tipo === 'texto'
                          ? 'texto'
                          : 'opções'}
                  </td>
                  <td className="muted small">
                    {!i.papel_alvo
                      ? 'todos'
                      : i.papel_alvo === 'sponsor'
                        ? 'patrocinador'
                        : i.papel_alvo}
                  </td>
                  <td>
                    {i.obrigatoria ? (
                      <span className="chip or">sim</span>
                    ) : (
                      <span className="muted small">não</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className="btn s"
                      onClick={() => {
                        setEditando(editando === i.codigo ? null : i.codigo)
                        setRascunho({})
                      }}
                    >
                      {editando === i.codigo ? 'Fechar' : 'Editar'}
                    </button>
                  </td>
                </tr>
                {editando === i.codigo && (
                  <tr key={`${i.id}-ed`}>
                    <td />
                    <td colSpan={6} style={{ paddingBottom: 18 }}>
                      <label className="f">
                        <span>Pergunta</span>
                        <textarea
                          defaultValue={i.pergunta}
                          onChange={(e) => setRascunho((r) => ({ ...r, pergunta: e.target.value }))}
                        />
                      </label>
                      <label className="f">
                        <span>Ajuda (o texto pequeno embaixo)</span>
                        <input
                          defaultValue={i.ajuda}
                          onChange={(e) => setRascunho((r) => ({ ...r, ajuda: e.target.value }))}
                        />
                      </label>
                      <div
                        style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}
                      >
                        <label className="f">
                          <span>Dimensão</span>
                          <select
                            defaultValue={i.dimensao}
                            onChange={(e) =>
                              setRascunho((r) => ({ ...r, dimensao: e.target.value }))
                            }
                          >
                            {Object.entries(DIMS).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="f">
                          <span>Quem vê</span>
                          <select
                            defaultValue={i.papel_alvo}
                            onChange={(e) =>
                              setRascunho((r) => ({ ...r, papel_alvo: e.target.value }))
                            }
                          >
                            <option value="">Todos</option>
                            <option value="sponsor">Patrocinador</option>
                            <option value="gestor">Gestor</option>
                            <option value="usuario">Usuário</option>
                          </select>
                        </label>
                        <label className="f">
                          <span>Condição de aparecer</span>
                          <input
                            defaultValue={i.condicional}
                            placeholder="ex.: nps<=8"
                            onChange={(e) =>
                              setRascunho((r) => ({ ...r, condicional: e.target.value }))
                            }
                          />
                        </label>
                        <label className="f">
                          <span>Rótulo 1 (ponta baixa)</span>
                          <input
                            defaultValue={i.rotulo_1}
                            onChange={(e) =>
                              setRascunho((r) => ({ ...r, rotulo_1: e.target.value }))
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                        <button className="btn p s" onClick={() => void salvar(i.codigo)}>
                          Salvar
                        </button>
                        {erro.includes('já tem respostas') && (
                          <button className="btn s" onClick={() => void salvar(i.codigo, true)}>
                            Assumir e salvar mesmo assim
                          </button>
                        )}
                        <button
                          className="btn g s"
                          onClick={() => {
                            setEditando(null)
                            setRascunho({})
                          }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>

      <p className="muted small" style={{ marginTop: 14 }}>
        O onboarding é a régua do que foi prometido; o encerramento é o que foi percebido. É a
        comparação dos dois que dá sentido ao número.
      </p>
    </>
  )
}
