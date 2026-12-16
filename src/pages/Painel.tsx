/* Painel — o que o dono abre para decidir.
 *
 * Ordem de leitura, nao e enfeite: 1) quem respondeu (sem isso o numero nao tem base),
 * 2) NPS com o motivo, 3) BSE e as dimensoes, 4) o que fazer com o que nao funcionou.
 *
 * O numero que aparece grande e o que ele usa na reuniao semanal. Cada um carrega o
 * "de onde vem": BSE sem Valor e Tecnica nao existe e vem escrito incompleto, em vez
 * de aparecer como zero.
 */
import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { api } from '@/lib/api'

interface Rodada {
  rodada_id: string
  project_key: string
  project_name: string
  client_name: string
  momento: string
  status: string
  convites: number
  respondidos: number
  pendentes: number
  bse: number | null
  incompleto: boolean
  nps: number | null
  dimensoes: Record<string, number>
  motivos: { quem: string; texto: string }[]
  abertos: { codigo: string; quem: string; texto: string }[]
  comentarios?: { bloco: number; quem: string; texto: string }[]
  caixa_geral?: { quem: string; texto: string }[]
  senioridade?: number | null
  consentimentos?: {
    contato: number
    depoimento: number
    publicacao: number
    total: number
  }
}

interface Dados {
  totais: {
    rodadas: number
    convites: number
    respondidos: number
    nps: number | null
    nps_media?: number | null
    bse_medio: number | null
    senioridade: number | null
    promotores: number
    neutros: number
    detratores: number
  }
  dimensoes: Record<string, number>
  rodadas: Rodada[]
  tratativas: {
    id: string
    project_key: string
    tipo: string
    descricao: string
    responsavel: string
    status: string
  }[]
  nota_metodo: string
}

const NOMES: Record<string, string> = {
  valor: 'Valor',
  tecnica: 'Técnica',
  conducao: 'Condução',
  prazo: 'Prazo',
}

export default function Painel() {
  const [d, setD] = useState<Dados | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const r = await api<Dados>('/backend/v1/jornada/painel')
      setD(r)
      setErro('')
    } catch {
      setErro('Não foi possível carregar o painel.')
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  if (carregando)
    return (
      <div className="empty">
        <p>Carregando…</p>
      </div>
    )

  if (erro) return <div className="aviso crit">{erro}</div>

  if (!d || d.totais.rodadas === 0)
    return (
      <div className="card empty">
        <h2>Nenhuma pesquisa ainda</h2>
        <p>
          O painel aparece quando a primeira rodada for aberta e o primeiro cliente responder. Abra
          a pesquisa em Projetos.
        </p>
      </div>
    )

  const t = d.totais
  const pct = t.convites > 0 ? Math.round((t.respondidos / t.convites) * 100) : 0

  return (
    <>
      <div className="ph">
        <div>
          <h1>Painel</h1>
          <p>
            O que o cliente respondeu, quem ainda não respondeu e o que precisa virar ação. A
            resposta é identificada — trate o que está aqui como conversa, não como nota anônima.
          </p>
        </div>
        <span className="sp" />
        <button className="btn" onClick={() => void carregar()}>
          Atualizar
        </button>
      </div>

      <div className="card kpis" style={{ marginBottom: 14 }}>
        <div className="kpi">
          <div className="l">Respostas</div>
          <div className="v num">
            {t.respondidos}/{t.convites}
          </div>
          <div className="d">{pct}% de retorno</div>
        </div>
        <div className="kpi">
          <div className="l">NPS</div>
          <div className="v num">{t.nps === null ? '—' : t.nps}</div>
          <div className="d">
            {t.nps_media !== undefined && t.nps_media !== null && <>média {t.nps_media} · </>}
            {t.promotores} promotor{t.promotores === 1 ? '' : 'es'} · {t.neutros} neutro
            {t.neutros === 1 ? '' : 's'} · {t.detratores} detrator{t.detratores === 1 ? '' : 'es'}
          </div>
        </div>
        <div className="kpi">
          <div className="l">BSE</div>
          <div className={`v num ${t.bse_medio === null ? 'muted' : ''}`}>
            {t.bse_medio === null ? '—' : t.bse_medio}
          </div>
          <div className="d">experiência de entrega, 0 a 100</div>
        </div>
        <div className="kpi">
          <div className="l">Senioridade alocada</div>
          <div className="v num">{t.senioridade === null ? '—' : t.senioridade}</div>
          <div className="d">1 = muito abaixo · 5 = muito acima</div>
        </div>
      </div>

      <div className="card">
        <h2>Dimensões</h2>
        <p className="sub">
          Média de todas as respostas válidas. Dimensão sem resposta não vira zero — fica de fora.
        </p>
        {Object.keys(d.dimensoes).length === 0 ? (
          <p className="muted small">Ainda sem respostas fechadas.</p>
        ) : (
          (['valor', 'tecnica', 'conducao', 'prazo'] as const).map((k) =>
            d.dimensoes[k] === undefined ? null : (
              <div className="dim" key={k}>
                <span>{NOMES[k]}</span>
                <div className="tr">
                  <div className="fl" style={{ width: `${d.dimensoes[k]}%` }} />
                </div>
                <span className="vl">{d.dimensoes[k]}</span>
              </div>
            ),
          )
        )}
      </div>

      <div className="card">
        <h2>Por projeto</h2>
        <p className="sub">
          Cada rodada é uma pesquisa. Rodada encerrada não recebe mais resposta.
        </p>
        <table className="t">
          <thead>
            <tr>
              <th>Projeto</th>
              <th>Momento</th>
              <th>Respostas</th>
              <th>NPS</th>
              <th>BSE</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {d.rodadas.map((r) => (
              <tr key={r.rodada_id}>
                <td>
                  <b>{r.project_name}</b>
                  <div className="muted small">
                    {r.client_name} · {r.project_key}
                  </div>
                </td>
                <td>
                  <span className="chip">
                    {r.momento === 'abertura' ? 'Onboarding' : 'Encerramento'}
                  </span>
                </td>
                <td className="num">
                  {r.respondidos}/{r.convites}
                  {r.pendentes > 0 && (
                    <span className="muted small">
                      {' '}
                      · {r.pendentes} pendente{r.pendentes === 1 ? '' : 's'}
                    </span>
                  )}
                </td>
                <td className="num">{r.nps === null ? '—' : r.nps}</td>
                <td className="num">
                  {r.incompleto ? (
                    <span className="chip warn" title="Falta Valor ou Técnica para a conta existir">
                      incompleto
                    </span>
                  ) : (
                    r.bse
                  )}
                </td>
                <td>
                  <span className={`chip ${r.status === 'encerrada' ? '' : 'ok'}`}>{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {d.rodadas.some((r) => r.motivos.length > 0) && (
        <div className="card">
          <h2>Por que deram essa nota</h2>
          <p className="sub">
            Campo que só aparece para quem deu até 8. É daqui que sai a ação — nota sem motivo não
            diz o que corrigir.
          </p>
          {d.rodadas.flatMap((r) =>
            r.motivos.map((m, i) => (
              <div
                key={r.rodada_id + i}
                style={{
                  padding: '11px 0',
                  borderTop: i === 0 ? 'none' : '1px solid var(--line)',
                }}
              >
                <div style={{ display: 'flex', gap: 9, alignItems: 'baseline' }}>
                  <span className="chip crit">nota baixa</span>
                  <b style={{ fontSize: 13 }}>{m.quem}</b>
                  <span className="muted small">· {r.project_name}</span>
                </div>
                <p style={{ fontSize: 13, marginTop: 5, color: 'var(--fg)' }}>{m.texto}</p>
              </div>
            )),
          )}
        </div>
      )}

      {(d.rodadas.some((r) => (r.comentarios || []).length > 0) ||
        d.rodadas.some((r) => (r.caixa_geral || []).length > 0)) && (
        <div className="card">
          <h2>Feedback geral</h2>
          <p className="sub">
            O que o cliente escreveu no último bloco, sem pergunta e sem nota. É onde costuma
            aparecer o que nenhuma escala captura.
          </p>
          {d.rodadas.flatMap((r) =>
            (r.caixa_geral || []).map((m, i) => (
              <div
                key={r.rodada_id + 'cg' + i}
                style={{ padding: '12px 0', borderTop: i === 0 ? 'none' : '1px solid var(--line)' }}
              >
                <div style={{ display: 'flex', gap: 9, alignItems: 'baseline' }}>
                  <span className="chip or">caixa geral</span>
                  <b style={{ fontSize: 13 }}>{m.quem}</b>
                  <span className="muted small">· {r.project_name}</span>
                </div>
                <p
                  style={{ fontSize: 13, marginTop: 5, color: 'var(--fg)', whiteSpace: 'pre-wrap' }}
                >
                  {m.texto}
                </p>
              </div>
            )),
          )}
          {d.rodadas.flatMap((r) =>
            (r.comentarios || []).map((m, i) => (
              <div
                key={r.rodada_id + 'cm' + i}
                style={{ padding: '12px 0', borderTop: '1px solid var(--line)' }}
              >
                <div style={{ display: 'flex', gap: 9, alignItems: 'baseline' }}>
                  <span className="chip">bloco {m.bloco}</span>
                  <b style={{ fontSize: 13 }}>{m.quem}</b>
                  <span className="muted small">· {r.project_name}</span>
                </div>
                <p
                  style={{ fontSize: 13, marginTop: 5, color: 'var(--fg)', whiteSpace: 'pre-wrap' }}
                >
                  {m.texto}
                </p>
              </div>
            )),
          )}
        </div>
      )}

      <div className="card">
        <h2>O que fazer com isso</h2>
        <p className="sub">
          Tratativa é o registro de que alguém pegou o problema. Sem isso o painel mostra e ninguém
          responde.
        </p>
        {d.tratativas.length === 0 ? (
          <div className="aviso warn">
            Nenhuma tratativa aberta. Se há nota baixa na lista acima, alguém precisa pegar.
          </div>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>O que é</th>
                <th>Responsável</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {d.tratativas.map((x) => (
                <tr key={x.id}>
                  <td>
                    <span className="chip">{x.tipo}</span>
                  </td>
                  <td>{x.descricao}</td>
                  <td className="muted">{x.responsavel || '—'}</td>
                  <td>
                    <span className={`chip ${x.status === 'concluida' ? 'ok' : 'warn'}`}>
                      {x.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="muted small" style={{ marginTop: 16 }}>
        {d.nota_metodo}
      </p>
    </>
  )
}
