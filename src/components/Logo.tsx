/* Marca da Benera.
 *
 * O logo e o mesmo arquivo que a Benera Central serve em producao — buscar de la
 * mantem as duas superficies visualmente identicas sem duplicar binario aqui.
 * A URL carrega o hash do build da Central: se ele mudar num deploy futuro, a imagem
 * falha e o `onError` cai no wordmark tipografico, que e o mesmo desenho em texto.
 * Ou seja: degrada, nunca quebra.
 *
 * O ARQUIVO E BRANCO. No back-end (fundo escuro) ele aparece como esta. No formulario
 * publico (fundo claro) ele desapareceria, entao a prop `escuro` aplica um filtro que
 * o inverte para tinta escura — um filtro CSS resolve sem precisar de um segundo PNG.
 */
import { useState } from 'react'

const LOGO_CENTRAL = 'https://benera-central-f167d.goskip.app/assets/logo-branco-B4mDqt_z.png'

export function Logo({ altura = 20, escuro = false }: { altura?: number; escuro?: boolean }) {
  const [falhou, setFalhou] = useState(false)

  // desenho de reserva: mesma familia, mesmo peso — nunca fica sem marca
  if (falhou) {
    return (
      <span
        style={{
          font: `600 ${altura}px Poppins, system-ui, sans-serif`,
          letterSpacing: '-0.03em',
          color: escuro ? '#14141a' : '#f5f3ee',
          lineHeight: 1,
        }}
      >
        Benera
      </span>
    )
  }

  return (
    <img
      src={LOGO_CENTRAL}
      alt="Benera"
      onError={() => setFalhou(true)}
      style={{
        height: altura,
        width: 'auto',
        display: 'block',
        // branco -> quase preto: inverte e mantem o desenho
        filter: escuro ? 'invert(1) brightness(0.12)' : undefined,
      }}
    />
  )
}

/** Marca sobre fundo escuro (menu lateral). */
export function MarcaClara({ altura = 20 }: { altura?: number }) {
  return (
    <span style={{ color: '#f5f3ee' }}>
      <Logo altura={altura} />
    </span>
  )
}
