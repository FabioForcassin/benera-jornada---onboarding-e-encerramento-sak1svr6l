/* Casca do back-end: menu lateral, topo e a pagina da vez.
 * Mesma anatomia da Benera Central (menu fixo, migalha, alternancia de tema, logo real)
 * para o dono nao reaprender navegacao a cada sistema novo. */
import { useEffect, useState, type ReactNode } from 'react'
import pb from '@/lib/pocketbase/client'
import { Logo } from '@/components/Logo'

const ITENS: { id: string; nome: string; rota: string }[] = [
  { id: 'projetos', nome: 'Projetos', rota: '/projetos' },
  { id: 'paginas', nome: 'Páginas', rota: '/paginas' },
  { id: 'painel', nome: 'Painel', rota: '/painel' },
  { id: 'instrumento', nome: 'Instrumento', rota: '/instrumento' },
]

export default function Casca({
  atual,
  titulo,
  ir,
  aoSair,
  children,
}: {
  atual: string
  titulo: string
  ir: (r: string) => void
  aoSair: () => void
  children: ReactNode
}) {
  const u = pb.authStore.record as { name?: string; email?: string } | null
  // tema lembrado entre visitas, como na Central
  const [tema, setTema] = useState<'dark' | 'light'>(
    (localStorage.getItem('bj-tema') as 'dark' | 'light') || 'dark',
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema)
    localStorage.setItem('bj-tema', tema)
  }, [tema])

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <Logo altura={19} />
        </div>
        <nav>
          <div className="nsec">Operação</div>
          {ITENS.map((i) => (
            <a
              key={i.id}
              href="#"
              className={`ni ${atual === i.id ? 'on' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                ir(i.rota)
              }}
            >
              {i.nome}
            </a>
          ))}
        </nav>
        <div className="foot">
          <button className="me" onClick={aoSair} title="Sair">
            <span className="av">{(u?.name || u?.email || '?')[0].toUpperCase()}</span>
            <div style={{ minWidth: 0 }}>
              <b>{u?.name || 'Usuário'}</b>
              <small>Sair</small>
            </div>
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="top">
          <div className="crumb">
            <span>Benera Jornada</span>
            <span>/</span>
            <b>{titulo}</b>
          </div>
          <span className="sp" />
          <button
            className="btn s g"
            onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')}
            title={tema === 'dark' ? 'Mudar para claro' : 'Mudar para escuro'}
            aria-label="Alternar tema"
          >
            {tema === 'dark' ? '☀︎' : '☾'}
          </button>
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  )
}
