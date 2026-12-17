/* EnviarLinks — escolho o projeto (na tela de detalhe), marco os integrantes e escolho
 * COMO entregar: e-mail, ou só gerar os links para mandar no WhatsApp.
 *
 * Duas mudanças de 16/12, ambas pedidas pelo dono depois de testar:
 *
 * 1. WHATSAPP COMO CAMINHO DE VERDADE. Antes só existia e-mail, e o e-mail do relay da
 *    plataforma caiu em Promoções no teste dele. Aqui cada pessoa ganha o link pronto do
 *    wa.me com a mensagem já escrita — ele abre a conversa certa e manda do próprio
 *    número. Não há envio automático: quem aperta enviar é ele, porque mensagem em massa
 *    para cliente não sai sem ele aprovar.
 *
 * 2. "SÓ GERAR OS LINKS" TAMBÉM SERVE AO LIMITE. O relay da plataforma entrega 10
 *    destinatários por hora. Numa lista de 20 pessoas, metade falharia em silêncio. Com o
 *    modo "somente links", nada é enviado por e-mail e nada é consumido.
 */
import { useState } from 'react'
import { api } from '@/lib/api'

export interface InterlocutorEnvio {
  id: string
  nome: string
  email: string
  celular?: string
  papel: string
}

interface Enviado {
  id: string
  nome: string
  email: string
  celular: string
  link: string
  wa_link: string
  wa_texto: string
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
  const [somenteLinks, setSomenteLinks] = useState(false)
  const [copiado, setCopiado] = useState('')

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
          corpo: {
            momento,
            ids: marcados,
            base: window.location.origin,
            somente_links: somenteLinks,
          },
          ms: 90000,
        },
      )
      setResultado(r.enviados || [])
      setMarcados([])
    } catch (e) {
      setErro('Não foi possível gerar. ' + (e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const copiar = async (texto: string, chave: string) => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(chave)
      setTimeout(() => setCopiado(''), 1800)
    } catch {
      setErro('Seu navegador não deixou copiar. Selecione o texto e copie na mão.')
    }
  }

  const falhas = resultado.filter((x) => !x.enviado && !somenteLinks).length
  const todosLinks = resultado.map((x) => x.nome + ' <' + x.email + '>: ' + x.link).join('\n')

  return (
    <div className="card">
      <h2>Enviar a pesquisa</h2>
      <p className="sub">
        Marque quem deve responder. Cada pessoa tem um link só dela — é o que impede que uma
        resposta seja atribuída a outra pessoa.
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
                  {i.celular ? (
                    <span className="muted small"> · {i.celular}</span>
                  ) : (
                    <span className="muted small" style={{ color: '#b98a3e' }}>
                      {' '}
                      · sem celular
                    </span>
                  )}
                </span>
                <span className="chip or">{PAPEL[i.papel] || i.papel}</span>
              </label>
            ))}
          </fieldset>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="f" style={{ margin: 0, minWidth: 190 }}>
              <span>Qual pesquisa</span>
              <select
                value={momento}
                onChange={(e) => setMomento(e.target.value as 'encerramento' | 'abertura')}
              >
                <option value="encerramento">Encerramento</option>
                <option value="abertura">Onboarding</option>
              </select>
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12.5,
                paddingBottom: 9,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={somenteLinks}
                onChange={(e) => setSomenteLinks(e.target.checked)}
              />
              Só gerar os links (não enviar e-mail)
            </label>
            <button
              className="btn p"
              onClick={() => void enviar()}
              disabled={ocupado || marcados.length === 0}
            >
              {ocupado
                ? 'Gerando…'
                : somenteLinks
                  ? `Gerar links de ${marcados.length} pessoa(s)`
                  : `Enviar para ${marcados.length} pessoa(s)`}
            </button>
          </div>

          <p className="muted small" style={{ marginTop: 8 }}>
            O e-mail sai do relay da plataforma (noreply@mail.goskip.dev) e por isso pode cair em
            Promoções. Para os casos que importam, use <b>WhatsApp</b>: o botão abre a conversa
            certa com a mensagem já escrita, e você manda do seu número.
          </p>
        </>
      )}

      {erro && (
        <div className="aviso crit" style={{ marginTop: 12 }}>
          {erro}
        </div>
      )}

      {resultado.length > 0 && (
        <div style={{ marginTop: 14 }}>
          {somenteLinks ? (
            <div className="aviso ok" style={{ marginBottom: 10 }}>
              {resultado.length} link(s) gerado(s). Nada foi enviado por e-mail.
            </div>
          ) : (
            <div className={`aviso ${falhas ? 'crit' : 'ok'}`} style={{ marginBottom: 10 }}>
              {resultado.length - falhas} e-mail(s) enviado(s)
              {falhas ? ` · ${falhas} falharam` : ''}.
            </div>
          )}

          {resultado.map((x) => (
            <div key={x.id} style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <b style={{ fontSize: 13 }}>{x.nome}</b>
                <span className="muted small">
                  {x.email}
                  {x.celular ? ` · ${x.celular}` : ' · sem celular cadastrado'}
                </span>
                <span className="sp" style={{ flex: 1 }} />
                {/* WhatsApp primeiro: é o caminho que ele pediu, e o que de fato chega */}
                <a
                  className="btn p s"
                  href={x.wa_link}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  Abrir WhatsApp
                </a>
                <button className="btn s" onClick={() => void copiar(x.wa_texto, x.id + '-t')}>
                  {copiado === x.id + '-t' ? 'copiado' : 'Copiar mensagem'}
                </button>
                <button className="btn s g" onClick={() => void copiar(x.link, x.id + '-l')}>
                  {copiado === x.id + '-l' ? 'copiado' : 'Copiar link'}
                </button>
              </div>
              {!somenteLinks && !x.enviado && x.erro && (
                <div className="muted small" style={{ color: '#b3271a', marginTop: 4 }}>
                  e-mail não saiu: {x.erro}
                </div>
              )}
              <div
                className="muted small"
                style={{ marginTop: 4, wordBreak: 'break-all', color: '#94a3b8' }}
              >
                {x.link}
              </div>
            </div>
          ))}

          <div style={{ marginTop: 12 }}>
            <button className="btn s" onClick={() => void copiar(todosLinks, 'todos')}>
              {copiado === 'todos' ? 'copiado' : 'Copiar todos os links'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
