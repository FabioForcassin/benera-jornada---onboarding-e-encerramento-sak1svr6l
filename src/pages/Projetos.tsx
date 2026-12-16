/* Projetos — onde a rodada nasce.
 *
 * O fluxo e o que o dono descreveu em 16/12: escolho o projeto, ponho o cliente e os
 * e-mails, abro a rodada, e o cliente recebe o link do formulario. Manual de proposito
 * ("vou deixar manual por enquanto"): nenhuma pesquisa dispara sozinha ao encerrar.
 *
 * Duas origens convivem: `central` (espelho lido da Benera Central) e `manual`. O selo
 * aparece na lista porque, no dia em que o mesmo projeto existir nos dois sistemas, ele
 * precisa saber qual lado mandou o dado.
 */
import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'

interface Rodada {
  id: string
  status: string
  momento: string
  aberta_em: string
}

interface Projeto {
  id: string
  project_key: string
  name: string
  client_name: string
  service_type: string
  stage: string
  owner_name: string
  origem: string
  abertura: Rodada | null
  encerramento: Rodada | null
}

const urlBase = () => window.location.origin

export default function Projetos({ ir }: { ir: (rota: string) => void }) {
  const [lista, setLista] = useState<Projeto[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [novo, setNovo] = useState(false)
  const [form, setForm] = useState({
    project_key: '',
    name: '',
    client_name: '',
    service_type: '',
    owner_name: '',
  })
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [interlocutores, setInterlocutores] = useState<
    { id: string; nome: string; email: string; papel: string }[]
  >([])
  const [novoInter, setNovoInter] = useState({ nome: '', email: '', cargo: '', papel: 'sponsor' })
  const [links, setLinks] = useState<{ nome: string; link: string; email: string }[]>([])
  const [copiado, setCopiado] = useState('')
  const [sincronizando, setSincronizando] = useState(false)
  const [msgSync, setMsgSync] = useState('')
  // flag por interlocutor: quem entra na rodada que vou abrir
  const [marcados, setMarcados] = useState<Record<string, boolean>>({})

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const r = (await pb.send('/backend/v1/jornada/projetos', { method: 'GET' })) as {
        projetos: Projeto[]
      }
      setLista(r.projetos || [])
      setErro('')
    } catch {
      setErro('Não foi possível carregar os projetos.')
    } finally {
      setCarregando(false)
    }
  }, [])

  // Puxa os projetos da Benera Central. Leitura apenas: este sistema nunca escreve la.
  const sincronizar = async () => {
    setSincronizando(true)
    setMsgSync('')
    setErro('')
    try {
      const r = (await pb.send('/backend/v1/jornada/sincronizar-central', {
        method: 'POST',
      })) as {
        total_na_central: number
        criados: number
        atualizados: number
        inativados: number
      }
      setMsgSync(
        `${r.total_na_central} projetos na Central · ${r.criados} novo${r.criados === 1 ? '' : 's'} · ${r.atualizados} atualizado${r.atualizados === 1 ? '' : 's'}${r.inativados ? ` · ${r.inativados} inativado${r.inativados === 1 ? '' : 's'}` : ''}`,
      )
      await carregar()
    } catch {
      setErro(
        'Nao consegui falar com a Benera Central agora. Os projetos que ja estao aqui continuam funcionando.',
      )
    } finally {
      setSincronizando(false)
    }
  }
  const abrirDetalhe = async (key: string) => {
    setSelecionado(key)
    setLinks([])
    try {
      const r = (await pb.send(`/backend/v1/jornada/projetos/${key}/interlocutores`, {
        method: 'GET',
      })) as { interlocutores: { id: string; nome: string; email: string; papel: string }[] }
      setInterlocutores(r.interlocutores || [])
    } catch {
      setInterlocutores([])
    }
  }

  const criar = async () => {
    try {
      await pb.send('/backend/v1/jornada/projetos', { method: 'POST', body: form })
      setNovo(false)
      setForm({ project_key: '', name: '', client_name: '', service_type: '', owner_name: '' })
      await carregar()
    } catch {
      setErro('Não foi possível criar. Verifique a chave e o nome.')
    }
  }

  const addInter = async () => {
    if (!selecionado) return
    try {
      await pb.send(`/backend/v1/jornada/projetos/${selecionado}/interlocutores`, {
        method: 'POST',
        body: novoInter,
      })
      setNovoInter({ nome: '', email: '', cargo: '', papel: 'sponsor' })
      await abrirDetalhe(selecionado)
    } catch {
      setErro('Não foi possível adicionar o interlocutor.')
    }
  }

  const abrirRodada = async (momento: 'abertura' | 'encerramento') => {
    if (!selecionado) return
    setErro('')
    try {
      const r = (await pb.send(`/backend/v1/jornada/projetos/${selecionado}/abrir`, {
        method: 'POST',
        body: { momento },
      })) as { convites: { nome: string; link: string; email: string }[] }
      setLinks(r.convites || [])
      await carregar()
    } catch (e) {
      const msg = String((e as { message?: string })?.message || '')
      setErro(
        msg.includes('interlocutor')
          ? 'Cadastre pelo menos um interlocutor antes de abrir a rodada.'
          : 'Não foi possível abrir a rodada. Se já existe uma aberta deste tipo, encerre antes.',
      )
    }
  }

  const copiar = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt)
      setCopiado(txt)
      setTimeout(() => setCopiado(''), 1600)
    } catch {
      setCopiado('')
    }
  }

  const proj = lista.find((p) => p.project_key === selecionado)

  // ja existe link para este e-mail na rodada aberta?
  const temLink = (email: string) => links.some((l) => l.email === email)

  if (novo)
    return (
      <>
        <div className="ph">
          <div>
            <h1>Novo projeto</h1>
            <p>
              Cadastro manual, para projeto que ainda não está na Benera Central. A chave é a
              identidade do projeto: não muda depois.
            </p>
          </div>
        </div>
        <div className="card">
          <label className="f">
            <span>Chave do projeto *</span>
            <input
              value={form.project_key}
              onChange={(e) => setForm({ ...form, project_key: e.target.value.toUpperCase() })}
              placeholder="PRJ-04"
            />
          </label>
          <label className="f">
            <span>Nome do projeto *</span>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Plano de cargos e salários"
            />
          </label>
          <label className="f">
            <span>Cliente</span>
            <input
              value={form.client_name}
              onChange={(e) => setForm({ ...form, client_name: e.target.value })}
              placeholder="ZEISS"
            />
          </label>
          <label className="f">
            <span>Tipo de serviço</span>
            <input
              value={form.service_type}
              onChange={(e) => setForm({ ...form, service_type: e.target.value })}
              placeholder="Cargos e Salários"
            />
          </label>
          <label className="f">
            <span>Responsável na Benera</span>
            <input
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
              placeholder="Fábio Forcassin"
            />
          </label>
          <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
            <button className="btn p" onClick={() => void criar()}>
              Criar projeto
            </button>
            <button className="btn g" onClick={() => setNovo(false)}>
              Cancelar
            </button>
          </div>
        </div>
      </>
    )

  if (selecionado && proj)
    return (
      <>
        <div className="ph">
          <div>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault()
                setSelecionado(null)
              }}
              style={{ fontSize: 12.5, color: 'var(--faint)', textDecoration: 'none' }}
            >
              ← Projetos
            </a>
            <h1 style={{ marginTop: 6 }}>{proj.name}</h1>
            <p>
              {proj.client_name || 'Sem cliente'} · {proj.project_key}
              {proj.service_type ? ` · ${proj.service_type}` : ''}
            </p>
          </div>
        </div>

        {erro && (
          <div className="aviso crit" style={{ marginBottom: 14 }}>
            {erro}
          </div>
        )}

        <div className="card">
          <h2>Quem responde</h2>
          <p className="sub">
            O papel decide o que a pessoa vê. Só o patrocinador responde sobre investimento e
            profundidade de análise — o usuário da entrega não tem essa visão.
          </p>

          <table className="t">
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Papel</th>
                <th>Enviar</th>
              </tr>
            </thead>
            <tbody>
              {interlocutores.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ color: 'var(--muted)' }}>
                    Nenhum interlocutor ainda.
                  </td>
                </tr>
              )}
              {interlocutores.map((i) => (
                <tr key={i.id}>
                  <td>
                    <b>{i.nome}</b>
                  </td>
                  <td className="muted">{i.email}</td>
                  <td>
                    <span className="chip or">
                      {i.papel === 'sponsor'
                        ? 'Patrocinador'
                        : i.papel === 'gestor'
                          ? 'Gestor'
                          : 'Usuário'}
                    </span>
                  </td>
                  <td>
                    <label
                      title={
                        temLink(i.email)
                          ? 'Link gerado — copie ou abra acima'
                          : 'Gera o link desta pessoa ao abrir a rodada'
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 7,
                        fontSize: 12,
                        color: 'var(--muted)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={marcados[i.id] === true}
                        onChange={(e) => setMarcados((m) => ({ ...m, [i.id]: e.target.checked }))}
                      />
                      {temLink(i.email) ? 'link pronto' : 'incluir'}
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.2fr 1.4fr 0.9fr 0.9fr auto',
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
            Abre a rodada e gera um link por respondente. Nada é enviado automaticamente — você
            copia o link e manda do seu jeito.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              className="btn p"
              onClick={() => void abrirRodada('abertura')}
              disabled={!!proj.abertura && proj.abertura.status !== 'encerrada'}
            >
              Abrir onboarding
              {proj.abertura && proj.abertura.status !== 'encerrada' ? ' (já aberto)' : ''}
            </button>
            <button
              className="btn p"
              onClick={() => void abrirRodada('encerramento')}
              disabled={!!proj.encerramento && proj.encerramento.status !== 'encerrada'}
            >
              Abrir encerramento
              {proj.encerramento && proj.encerramento.status !== 'encerrada' ? ' (já aberto)' : ''}
            </button>
            {proj.encerramento && (
              <button
                className="btn"
                onClick={() => ir(`/painel`)}
                title="Ver quem respondeu e a pontuação"
              >
                Ver painel
              </button>
            )}
          </div>

          {links.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div className="aviso ok" style={{ marginBottom: 12 }}>
                Rodada aberta. Cada link é individual — não troque os respondentes de link.
              </div>
              {links.map((l) => (
                <div
                  key={l.link}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 0',
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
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
                      maxWidth: 320,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {urlBase()}
                    {l.link}
                  </code>
                  <button className="btn s" onClick={() => void copiar(urlBase() + l.link)}>
                    {copiado === urlBase() + l.link ? '✓ Copiado' : 'Copiar'}
                  </button>
                  <a
                    className="btn s"
                    href={`${urlBase()}${l.link}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      </>
    )

  return (
    <>
      <div className="ph">
        <div>
          <h1>Projetos</h1>
          <p>
            Cada projeto tem dois momentos: o onboarding, antes de começar, e o encerramento, quando
            a entrega acaba. A pesquisa é manual — abre quando você quiser.
          </p>
        </div>
        <span className="sp" />
        <button className="btn" onClick={() => void sincronizar()} disabled={sincronizando}>
          {sincronizando ? 'Puxando…' : 'Puxar da Central'}
        </button>
        <button className="btn p" onClick={() => setNovo(true)}>
          Novo projeto
        </button>
      </div>

      {msgSync && (
        <div className="aviso ok" style={{ marginBottom: 12 }}>
          {msgSync}
        </div>
      )}

      {erro && (
        <div className="aviso crit" style={{ marginBottom: 14 }}>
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
              Cadastre o primeiro projeto para poder abrir a pesquisa. Se ele já existe na Benera
              Central, o espelho pode ser sincronizado.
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
                  onClick={() => void abrirDetalhe(p.project_key)}
                >
                  <td>
                    <b>{p.name}</b>
                    <div className="muted small">
                      {p.project_key}
                      {p.origem === 'central' ? ' · veio da Central' : ''}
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
