/* Rotas do sistema.
 *
 * Duas familias bem separadas:
 *  · /f/:token  — formulario publico, SEM login. O token do convite e a credencial.
 *  · o resto    — back-end do dono, exige login.
 * Se as duas se misturarem, um dia o formulario pede senha para um C-level de cliente.
 */
import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import './estilo/jornada.css'
import Casca from '@/components/Casca'
import Entrar from '@/pages/Entrar'
import Formulario from '@/pages/Formulario'
import Projetos from '@/pages/Projetos'
import Paginas from '@/pages/Paginas'
import Painel from '@/pages/Painel'
import Instrumento from '@/pages/Instrumento'

function Sistema() {
  const [logado, setLogado] = useState(!!pb.authStore.token)
  const [rota, setRota] = useState(
    window.location.pathname.startsWith('/painel')
      ? '/painel'
      : window.location.pathname.startsWith('/paginas')
        ? '/paginas'
        : window.location.pathname.startsWith('/instrumento')
          ? '/instrumento'
          : '/projetos',
  )
  const nav = useNavigate()

  useEffect(() => {
    const off = pb.authStore.onChange(() => setLogado(!!pb.authStore.token))
    return () => off()
  }, [])

  const ir = (r: string) => {
    setRota(r)
    nav(r)
  }

  if (!logado) return <Entrar aoEntrar={() => setLogado(true)} />

  const titulo =
    rota === '/paginas'
      ? 'Páginas'
      : rota === '/painel'
        ? 'Painel'
        : rota === '/instrumento'
          ? 'Instrumento'
          : 'Projetos'
  const atual =
    rota === '/paginas'
      ? 'paginas'
      : rota === '/painel'
        ? 'painel'
        : rota === '/instrumento'
          ? 'instrumento'
          : 'projetos'

  return (
    <Casca
      atual={atual}
      titulo={titulo}
      ir={ir}
      aoSair={() => {
        pb.authStore.clear()
        setLogado(false)
      }}
    >
      {rota === '/paginas' ? (
        <Paginas />
      ) : rota === '/painel' ? (
        <Painel />
      ) : rota === '/instrumento' ? (
        <Instrumento />
      ) : (
        <Projetos ir={ir} />
      )}
    </Casca>
  )
}

const App = () => (
  <BrowserRouter>
    <Routes>
      {/* publico: o cliente abre o link e responde, sem conta */}
      <Route path="/f/:token" element={<Formulario />} />
      {/* back-end */}
      <Route path="/projetos" element={<Sistema />} />
      <Route path="/painel" element={<Sistema />} />
      <Route path="/instrumento" element={<Sistema />} />
      <Route path="/paginas" element={<Sistema />} />
      <Route path="/" element={<Navigate to="/projetos" replace />} />
      <Route path="*" element={<Navigate to="/projetos" replace />} />
    </Routes>
  </BrowserRouter>
)

export default App
