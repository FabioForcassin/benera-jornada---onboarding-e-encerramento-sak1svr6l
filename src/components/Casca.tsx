/* Casca do back-end: menu lateral, topo e a pagina da vez.
 * Mesma anatomia da Benera Central (menu fixo, migalha, area de conteudo) para o dono
 * nao reaprender navegacao a cada sistema novo. */
import { type ReactNode } from 'react'
import pb from '@/lib/pocketbase/client'

const ITENS: { id: string; nome: string; rota: string }[] = [
  { id: 'projetos', nome: 'Projetos', rota: '/projetos' },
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
  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <span className="mark">B</span>
          <div>
            <b>Benera Jornada</b>
            <small>Onboarding &amp; encerramento</small>
          </div>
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
        </header>
        <main className="page">{children}</main>
      </div>
    </div>
  )
}
