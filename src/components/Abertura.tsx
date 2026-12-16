/* Abertura — a primeira tela dos dois formularios (onboarding e encerramento).
 *
 * POR QUE VIROU COMPONENTE (16/12): a previa em /paginas tinha a sua propria copia da
 * abertura. Quando o dono pediu as mudancas, o formulario real mudou e a previa nao —
 * ele abriu "Paginas" e viu o desenho antigo. Duas copias do mesmo desenho sempre
 * divergem; agora existe UMA, usada pelos dois. Se mudar aqui, muda nos dois.
 *
 * A previa passa `previo` e desliga o botao; o formulario de verdade grava os
 * consentimentos ao clicar em Comecar.
 */
import { Logo as Marca } from '@/components/Logo'

export interface Contexto {
  consent_contato: boolean
  consent_depoimento: boolean
  consent_publicacao: boolean
  papel_declarado: string
}

export const PAPEIS: { v: string; l: string }[] = [
  { v: 'sponsor', l: 'Patrocinador do projeto' },
  { v: 'gestor', l: 'Gestor envolvido' },
  { v: 'usuario', l: 'Usuário das entregas' },
]

const CONSENTIMENTOS = [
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
]

const rotulo = (t: string) => (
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
    {t}
  </div>
)

export default function Abertura({
  momento,
  projeto,
  cliente,
  respondente,
  totalPerguntas,
  totalBlocos,
  minutos,
  ctx,
  setCtx,
  erro,
  aoComecar,
  previo = false,
}: {
  momento: 'abertura' | 'encerramento'
  projeto: string
  cliente: string
  respondente: string
  totalPerguntas: number
  totalBlocos: number
  minutos: number
  ctx: Contexto
  setCtx: (f: (c: Contexto) => Contexto) => void
  erro?: string | null
  aoComecar?: () => void
  previo?: boolean
}) {
  return (
    <>
      <div className="brandbar">
        <Marca altura={22} escuro />
      </div>

      <div className="card">
        <div className="kicker">
          {momento === 'abertura' ? 'Abertura de projeto' : 'Encerramento de projeto'}
        </div>
        <h1 style={{ marginTop: 10 }}>{projeto || 'Seu projeto com a Benera'}</h1>
        <p className="lead" style={{ marginTop: 5, fontSize: 13, color: '#6b7280' }}>
          {respondente ? `${respondente} · ` : ''}
          {cliente}
        </p>

        <p className="lead" style={{ marginTop: 20 }}>
          {momento === 'abertura'
            ? 'Esta pesquisa é o ponto de partida do seu projeto. O que você apontar aqui é a régua do que vamos entregar — e no encerramento voltamos a estas mesmas perguntas para comparar o que foi prometido com o que foi percebido.'
            : 'Esta pesquisa é importante para a Benera. É com ela que continuamos evoluindo nossos produtos e serviços e entendemos, de verdade, como foi a sua experiência ao longo do projeto.'}
        </p>
        <p className="lead" style={{ marginTop: 12 }}>
          São <b>{totalPerguntas} perguntas</b> em <b>{totalBlocos} blocos</b>, e você vai gastar
          cerca de <b>{minutos} minutos</b>. Não existe resposta certa: o que você apontar é o que
          muda o próximo projeto. Cada bloco salva sozinho — se precisar parar, volta pelo mesmo
          link e continua de onde estava.
        </p>

        {/* confidencialidade: dito na cara, nao em letra miuda */}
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
            Esta pesquisa <b>não é anônima</b>. Suas respostas são identificadas e compõem o banco
            de dados da Benera, com o seu nome, para que a gente possa voltar e tratar o que não
            funcionou.
          </p>
          <p style={{ fontSize: 12.5, color: '#4b4234', lineHeight: 1.6, margin: '9px 0 0' }}>
            O que você escrever é tratado como informação confidencial: fica restrito ao sócio
            responsável e não é publicado, citado ou usado em site, redes sociais ou material
            comercial <b>a menos que você autorize abaixo</b>. Você pode responder sem autorizar
            nada — e sua resposta vale do mesmo jeito.
          </p>
        </div>

        {/* tres consentimentos */}
        <div style={{ marginTop: 20 }}>
          {rotulo('Autorizações (marque o que você quiser)')}
          {CONSENTIMENTOS.map((o) => (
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
                cursor: previo ? 'default' : 'pointer',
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
                  style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: '#111827' }}
                >
                  {o.t}
                </span>
                <span style={{ display: 'block', fontSize: 12, color: '#6b7280', marginTop: 1 }}>
                  {o.d}
                </span>
              </span>
            </label>
          ))}
        </div>

        {/* papel declarado */}
        <div style={{ marginTop: 20 }}>
          {rotulo('Qual foi o seu papel no projeto? *')}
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
                  border: ctx.papel_declarado === p.v ? '1px solid #0f172a' : '1px solid #d5d1c6',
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
          onClick={aoComecar}
          className="btn p"
          disabled={previo}
          style={{
            width: '100%',
            height: 46,
            marginTop: 22,
            fontSize: 14.5,
            opacity: previo ? 0.55 : 1,
            cursor: previo ? 'default' : 'pointer',
          }}
        >
          Começar
        </button>
        <p style={{ fontSize: 11, color: '#9a948a', marginTop: 10, textAlign: 'center' }}>
          {previo
            ? 'Prévia: no link real, ao clicar aqui as escolhas acima são gravadas com a pesquisa.'
            : 'Ao clicar em começar, suas escolhas acima são registradas junto com a pesquisa.'}
        </p>
      </div>
    </>
  )
}
