/* Projetos — onde a rodada nasce.
 *
 * Fluxo (pedido do dono, 16/12): a lista bebe da Benera Central; escolho o projeto,
 * cadastro quem quero entrevistar com o papel de cada um, abro a rodada e recebo um
 * link por pessoa. Manual de proposito: nada dispara sozinho ao encerrar um projeto.
 *
 * Duas origens convivem: `central` (espelho lido) e `manual` (criado aqui). O selo
 * aparece na lista porque, no dia em que o mesmo projeto existir nos dois lados, ele
 * precisa saber qual mandou o dado.
 */
import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import EnviarLinks from '@/components/EnviarLinks'

interface Rodada {
  id: string
  status: string
  momento: string
}

interface Projeto {
  id: string
  project_key: string
  name: string
  client_name: string
  service_type: string
  stage: string
  origem: string
  abertura: Rodada | null
  encerramento: Rodada | null
}

interface Interlocutor {
  id: string
  nome: string
  email: string
  papel: string
  cargo?: string
  celular?: string
}

interface Link {
  nome: string
  email: string
  link: string
}

const PAPEL: Record<string, string> = {
  sponsor: 'Patrocinador',
  gestor: 'Gestor',
  usuario: 'Usuário',
}

export default function Projetos({ ir }: { ir: (r: string) => void }) {
  const [lista, setLista] = useState<Projeto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')

  // detalhe
  const [chave, setChave] = useState<string | null>(null)
  const [inter, setInter] = useState<Interlocutor[]>([])
  const [novoInter, setNovoInter] = useState({
    nome: '',
    email: '',
    celular: '',
    cargo: '',
    papel: 'sponsor',
  })
  const [links, setLinks] = useState<Link[]>([])
  const [copiado, setCopiado] = useState('')

  // criacao manual
  const [novo, setNovo] = useState(false)
  const [form, setForm] = useState({
    project_key: '',
    name: '',
    client_name: '',
    service_type: '',
    owner_name: '',
  })

  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const r = await api<{ projetos: Projeto[] }>('/backend/v1/jornada/projetos')
      setLista(r.projetos || [])
    } catch (e) {
      setErro('Não foi possível carregar os projetos. ' + (e as Error).message)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const abrir = useCallback(async (k: string) => {
    setChave(k)
    setLinks([])
    setErro('')
    try {
      const r = await api<{ interlocutores: Interlocutor[] }>(
        `/backend/v1/jornada/projetos/${k}/interlocutores`,
      )
      setInter(r.interlocutores || [])
    } catch {
      setInter([])
    }
  }, [])

  const sincronizar = async () => {
    setOcupado(true)
    setErro('')
    setAviso('')
    try {
      const r = await api<{
        total_na_central: number
        criados: number
        atualizados: number
        inativados: number
      }>('/backend/v1/jornada/sincronizar-central', { metodo: 'POST', corpo: {}, ms: 40000 })
      setAviso(
        `${r.total_na_central} na Central · ${r.criados} novo(s) · ${r.atualizados} atualizado(s)` +
          (r.inativados ? ` · ${r.inativados} inativado(s)` : ''),
      )
      await carregar()
    } catch (e) {
      setErro('Não consegui falar com a Benera Central. ' + (e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const criar = async () => {
    setErro('')
    try {
      await api('/backend/v1/jornada/projetos', { metodo: 'POST', corpo: form })
      setNovo(false)
      setForm({ project_key: '', name: '', client_name: '', service_type: '', owner_name: '' })
      await carregar()
    } catch (e) {
      setErro('Não foi possível criar. ' + (e as Error).message)
    }
  }

  const addInter = async () => {
    if (!chave) return
    setErro('')
    try {
      await api(`/backend/v1/jornada/projetos/${chave}/interlocutores`, {
        metodo: 'POST',
        corpo: novoInter,
      })
      setNovoInter({ nome: '', email: '', celular: '', cargo: '', papel: 'sponsor' })
      await abrir(chave)
    } catch (e) {
      setErro('Não foi possível adicionar. ' + (e as Error).message)
    }
  }

  const abrirRodada = async (momento: 'abertura' | 'encerramento') => {
    if (!chave) return
    setErro('')
    setAviso('')
    try {
      const r = await api<{ convites: Link[] }>(`/backend/v1/jornada/projetos/${chave}/abrir`, {
        metodo: 'POST',
        corpo: { momento },
      })
      setLinks(r.convites || [])
      await carregar()
    } catch (e) {
      setErro('Não foi possível abrir a rodada. ' + (e as Error).message)
    }
  }

  const copiar = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt)
      setCopiado(txt)
      window.setTimeout(() => setCopiado(''), 1600)
    } catch {
      setCopiado('')
    }
  }

  const base = window.location.origin
  const proj = lista.find((p) => p.project_key === chave)
  const rodadaAberta = proj
    ? proj.encerramento && proj.encerramento.status !== 'encerrada'
      ? 'encerramento'
      : proj.abertura && proj.abertura.status !== 'encerrada'
        ? 'abertura'
        : null
    : null

  // ------------------------------------------------------------- criar manual
  if (novo)
    return (
      <>
        <div className="ph">
          <div>
            <h1>Novo projeto</h1>
            <p>
              Para um projeto que ainda não está na Central. A chave é a identidade: não muda
              depois. Quando o projeto existir na Central, a sincronização atualiza este mesmo
              registro.
            </p>
          </div>
        </div>
        {erro && (
          <div className="aviso crit" style={{ marginBottom: 12 }}>
            {erro}
          </div>
        )}
        <div className="card">
          <label className="f">
            <span>Chave *</span>
            <input
              value={form.project_key}
              onChange={(e) => setForm({ ...form, project_key: e.target.value.toUpperCase() })}
              placeholder="PRJ-04"
            />
          </label>
          <label className="f">
            <span>Nome do projeto *</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="f">
            <span>Cliente</span>
            <input
              value={form.client_name}
              onChange={(e) => setForm({ ...form, client_name: e.target.value })}
            />
          </label>
          <label className="f">
            <span>Tipo de serviço</span>
            <input
              value={form.service_type}
              onChange={(e) => setForm({ ...form, service_type: e.target.value })}
            />
          </label>
          <label className="f">
            <span>Responsável na Benera</span>
            <input
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
            />
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn p" onClick={() => void criar()}>
              Criar
            </button>
            <button className="btn g" onClick={() => setNovo(false)}>
              Cancelar
            </button>
          </div>
        </div>
      </>
    )

  // ------------------------------------------------------------- detalhe
  if (chave && proj)
    return (
      <>
        <div className="ph">
          <div>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault()
                setChave(null)
              }}
              style={{ fontSize: 12.5, color: 'var(--faint)', textDecoration: 'none' }}
            >
              ← Projetos
            </a>
            <h1 style={{ marginTop: 6 }}>{proj.name}</h1>
            <p>
              {proj.client_name || 'Sem cliente'} · {proj.project_key}
              {proj.stage ? ` · ${proj.stage}` : ''}
            </p>
          </div>
        </div>

        {erro && (
          <div className="aviso crit" style={{ marginBottom: 12 }}>
            {erro}
          </div>
        )}

        <div className="card">
          <h2>Quem responde</h2>
          <p className="sub">
            O papel decide o que a pessoa vê: só o patrocinador responde sobre investimento e
            profundidade de análise. Quem tem marcado entra na rodada que você abrir.
          </p>

          <table className="t">
            <thead>
              <tr>
                <th style={{ width: 34 }}>Enviar</th>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Papel</th>
              </tr>
            </thead>
            <tbody>
              {inter.length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">
                    Ninguém cadastrado ainda.
                  </td>
                </tr>
              )}
              {inter.map((i) => {
                const l = links.find((x) => x.email === i.email)
                return (
                  <tr key={i.id}>
                    <td>
                      <span
                        title={l ? 'Link já gerado — está na lista abaixo' : 'Entra na rodada'}
                        style={{
                          display: 'inline-block',
                          width: 9,
                          height: 9,
                          borderRadius: 999,
                          background: l ? 'var(--ok)' : 'var(--line-2)',
                        }}
                      />
                    </td>
                    <td>
                      <b>{i.nome}</b>
                    </td>
                    <td className="muted">{i.email}</td>
                    <td>
                      <span className="chip or">{PAPEL[i.papel] || i.papel}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.1fr 1.3fr 0.8fr 0.9fr auto',
              gap: 8,
              marginTop: 14,
              alignItems: 'end',
            }}
          >
            <label className="f" style={{ margin: 0 }}>
              <span>Nome</span>
              <input
                value={novoInter.nome}
                onChange={(e) => setNovoInter({ ...novoInter, nome: e.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              <span>E-mail</span>
              <input
                value={novoInter.email}
                onChange={(e) => setNovoInter({ ...novoInter, email: e.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              <span>Cargo</span>
              <input
                value={novoInter.cargo}
                onChange={(e) => setNovoInter({ ...novoInter, cargo: e.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              <span>Celular</span>
              <input
                value={novoInter.celular}
                placeholder="(11) 99999-9999"
                onChange={(e) => setNovoInter({ ...novoInter, celular: e.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              <span>Papel</span>
              <select
                value={novoInter.papel}
                onChange={(e) => setNovoInter({ ...novoInter, papel: e.target.value })}
              >
                <option value="sponsor">Patrocinador</option>
                <option value="gestor">Gestor</option>
                <option value="usuario">Usuário</option>
              </select>
            </label>
            <button className="btn" onClick={() => void addInter()}>
              Adicionar
            </button>
          </div>
        </div>

        <div className="card">
          <h2>Abrir a pesquisa</h2>
          <p className="sub">
            Gera um link por respondente. Nada é enviado automaticamente — você copia e manda do seu
            jeito.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              className="btn p"
              onClick={() => void abrirRodada('abertura')}
              disabled={rodadaAberta === 'abertura'}
            >
              {rodadaAberta === 'abertura' ? 'Onboarding aberto' : 'Abrir onboarding'}
            </button>
            <button
              className="btn p"
              onClick={() => void abrirRodada('encerramento')}
              disabled={rodadaAberta === 'encerramento'}
            >
              {rodadaAberta === 'encerramento' ? 'Encerramento aberto' : 'Abrir encerramento'}
            </button>
            <button className="btn" onClick={() => ir('/paginas')}>
              Ver a página antes
            </button>
          </div>

          {links.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div className="aviso ok" style={{ marginBottom: 10 }}>
                Rodada aberta. Cada link é individual — não troque os respondentes de link.
              </div>
              {links.map((l) => (
                <div
                  key={l.email}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 0',
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b style={{ fontSize: 13 }}>{l.nome}</b>
                    <div className="muted small">{l.email}</div>
                  </div>
                  <code
                    style={{
                      fontSize: 11.5,
                      color: 'var(--accent-ink)',
                      background: 'var(--surface-2)',
                      padding: '5px 9px',
                      borderRadius: 7,
                      maxWidth: 300,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {base}
                    {l.link}
                  </code>
                  <button className="btn s" onClick={() => void copiar(base + l.link)}>
                    {copiado === base + l.link ? '✓ Copiado' : 'Copiar'}
                  </button>
                  <a className="btn s" href={l.link} target="_blank" rel="noreferrer">
                    Abrir
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        <EnviarLinks projectKey={chave} interlocutores={inter} />
      </>
    )

  // ------------------------------------------------------------- lista
  return (
    <>
      <div className="ph">
        <div>
          <h1>Projetos</h1>
          <p>
            A lista bebe da Benera Central. Cada projeto tem dois momentos: o onboarding, antes de
            começar, e o encerramento, quando a entrega acaba. A pesquisa abre quando você quiser.
          </p>
        </div>
        <span className="sp" />
        <button className="btn" onClick={() => void sincronizar()} disabled={ocupado}>
          {ocupado ? 'Puxando…' : 'Puxar da Central'}
        </button>
        <button className="btn p" onClick={() => setNovo(true)}>
          Novo projeto
        </button>
      </div>

      {aviso && (
        <div className="aviso ok" style={{ marginBottom: 12 }}>
          {aviso}
        </div>
      )}
      {erro && (
        <div className="aviso crit" style={{ marginBottom: 12 }}>
          {erro}
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {carregando ? (
          <div className="empty">
            <p>Carregando…</p>
          </div>
        ) : lista.length === 0 ? (
          <div className="empty">
            <h2>Nenhum projeto ainda</h2>
            <p>
              Clique em <b>Puxar da Central</b> para trazer os projetos cadastrados lá, ou cadastre
              um novo à mão.
            </p>
          </div>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th>Projeto</th>
                <th>Cliente</th>
                <th>Etapa</th>
                <th>Onboarding</th>
                <th>Encerramento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr
                  key={p.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => void abrir(p.project_key)}
                >
                  <td>
                    <b>{p.name}</b>
                    <div className="muted small">
                      {p.project_key}
                      {p.origem === 'central' ? ' · da Central' : ' · manual'}
                    </div>
                  </td>
                  <td className="muted">{p.client_name || '—'}</td>
                  <td className="muted small">{p.stage || '—'}</td>
                  <td>
                    {p.abertura ? (
                      <span className={`chip ${p.abertura.status === 'encerrada' ? '' : 'ok'}`}>
                        {p.abertura.status === 'encerrada' ? 'encerrado' : 'aberto'}
                      </span>
                    ) : (
                      <span className="muted small">—</span>
                    )}
                  </td>
                  <td>
                    {p.encerramento ? (
                      <span className={`chip ${p.encerramento.status === 'encerrada' ? '' : 'ok'}`}>
                        {p.encerramento.status === 'encerrada' ? 'encerrado' : 'aberto'}
                      </span>
                    ) : (
                      <span className="muted small">—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span className="btn s">Abrir</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
