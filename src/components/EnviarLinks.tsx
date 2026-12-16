/* EnviarLinks — escolho o projeto (na tela de detalhe), marco os integrantes e o servidor
 * manda um e-mail com o link individual de cada um. Usa o mesmo convite e o mesmo /f/:token
 * da abertura de rodada: nada paralelo.
 */
import { useState } from 'react'
import { api } from '@/lib/api'

export interface InterlocutorEnvio {
  id: string
  nome: string
  email: string
  papel: string
}

interface Enviado {
  id: string
  nome: string
  email: string
  link: string
  enviado: boolean
  erro: string
}

const PAPEL: Record<string, string> = {
  sponsor: 'Patrocinador',
  gestor: 'Gestor',
  usuario: 'Usuário',
}

export default function EnviarLinks({
  projectKey,
  interlocutores,
}: {
  projectKey: string
  interlocutores: InterlocutorEnvio[]
}) {
  const [momento, setMomento] = useState<'encerramento' | 'abertura'>('encerramento')
  const [marcados, setMarcados] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [resultado, setResultado] = useState<Enviado[]>([])

  const alternar = (id: string) =>
    setMarcados((atual) => (atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id]))

  const enviar = async () => {
    setErro('')
    setResultado([])
    setOcupado(true)
    try {
      const r = await api<{ enviados: Enviado[] }>(
        `/backend/v1/jornada/projetos/${projectKey}/enviar-links`,
        {
          metodo: 'POST',
          corpo: { momento, ids: marcados, base: window.location.origin },
          ms: 60000,
        },
      )
      setResultado(r.enviados || [])
      setMarcados([])
    } catch (e) {
      setErro('Não foi possível enviar. ' + (e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const falhas = resultado.filter((x) => !x.enviado).length

  return (
    <div className="card">
      <h2>Enviar link por e-mail</h2>
      <p className="sub">
        Marque quem deve responder. Cada integrante recebe um e-mail com o link dele, só dele.
      </p>

      {interlocutores.length === 0 ? (
        <p className="muted small">Cadastre integrantes acima para poder enviar os links.</p>
      ) : (
        <>
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 12px' }}>
            <legend style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              Integrantes do projeto
            </legend>
            {interlocutores.map((i) => (
              <label
                key={i.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 0',
                  borderTop: '1px solid var(--line)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={marcados.includes(i.id)}
                  onChange={() => alternar(i.id)}
                />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 13 }}>{i.nome}</b>
                  <span className="muted small"> · {i.email}</span>
                </span>
                <span className="chip or">{PAPEL[i.papel] || i.papel}</span>
              </label>
            ))}
          </fieldset>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="f" style={{ margin: 0, minWidth: 200 }}>
              <span>Qual pesquisa</span>
              <select
                value={momento}
                onChange={(e) => setMomento(e.target.value as 'encerramento' | 'abertura')}
              >
                <option value="encerramento">Encerramento</option>
                <option value="abertura">Onboarding</option>
              </select>
            </label>
            <button
              className="btn p"
              onClick={() => void enviar()}
              disabled={ocupado || marcados.length === 0}
            >
              {ocupado ? 'Enviando…' : `Enviar link para ${marcados.length} integrante(s)`}
            </button>
          </div>
        </>
      )}

      {erro && (
        <div className="aviso crit" style={{ marginTop: 12 }}>
          {erro}
        </div>
      )}
      {resultado.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className={`aviso ${falhas ? 'crit' : 'ok'}`} style={{ marginBottom: 10 }}>
            {resultado.length - falhas} e-mail(s) enviado(s)
            {falhas ? ` · ${falhas} falharam` : ''}.
          </div>
          {resultado.map((x) => (
            <div
              key={x.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 0',
                borderTop: '1px solid var(--line)',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 13 }}>{x.nome}</b>
                <div className="muted small">
                  {x.email} · {x.enviado ? 'enviado' : `não enviado (${x.erro})`}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
