/* Entrar — mesma linguagem da Benera Central (cartao limpo, campo claro, um botao). */
import { useState, type FormEvent } from 'react'
import pb from '@/lib/pocketbase/client'
import { api } from '@/lib/api'

export default function Entrar({ aoEntrar }: { aoEntrar: () => void }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      await pb.collection('users').authWithPassword(email.trim(), senha)
      aoEntrar()
    } catch {
      setErro('E-mail ou senha incorretos.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="pub">
      <div className="wrap" style={{ maxWidth: 430, paddingTop: 64 }}>
        <div className="brandbar" style={{ justifyContent: 'center', marginBottom: 18 }}>
          <span className="mark">B</span>
          <div>
            <b>Benera Jornada</b>
            <small>Onboarding &amp; encerramento</small>
          </div>
        </div>
        <form className="card" onSubmit={enviar}>
          <h1 style={{ fontSize: 21 }}>Entrar</h1>
          <p className="lead" style={{ fontSize: 13, marginTop: 6, marginBottom: 20 }}>
            Sistema interno de pesquisa de projetos.
          </p>
          <label className="f" style={{ color: '#4b5563' }}>
            <span style={{ color: '#6b7280' }}>E-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              style={{ background: '#fff', borderColor: '#d5d1c6', color: '#111827' }}
            />
          </label>
          <label className="f" style={{ color: '#4b5563' }}>
            <span style={{ color: '#6b7280' }}>Senha</span>
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="current-password"
              style={{ background: '#fff', borderColor: '#d5d1c6', color: '#111827' }}
            />
          </label>
          {erro && (
            <div
              className="aviso crit"
              style={{ marginBottom: 12, background: '#fce6e2', color: '#b3271a', border: 0 }}
            >
              {erro}
            </div>
          )}
          <button
            className="btn p"
            type="submit"
            disabled={ocupado}
            style={{ width: '100%', height: 44 }}
          >
            {ocupado ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
        <div className="foot">© 2026 Benera Consultoria</div>
      </div>
    </div>
  )
}
