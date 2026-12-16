/* Marca da Benera.
 *
 * O logo e o mesmo arquivo que a Benera Central serve em producao — buscar de la
 * mantem as duas superficies visualmente identicas sem duplicar binario aqui.
 * A URL carrega o hash do build da Central: se ele mudar num deploy futuro, a imagem
 * falha e o `onError` cai no wordmark tipografico, que e o mesmo desenho em texto.
 * Ou seja: degrada, nunca quebra.
 */
import { useState } from 'react'

const LOGO_CENTRAL = 'https://benera-central-f167d.goskip.app/assets/logo-branco-B4mDqt_z.png'

export function Logo({ altura = 20 }: { altura?: number }) {
  const [falhou, setFalhou] = useState(false)

  if (falhou) {
    return (
      <span
        style={{
          font: `600 ${altura}px Poppins, system-ui, sans-serif`,
          letterSpacing: '-0.03em',
          color: 'currentColor',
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
      style={{ height: altura, width: 'auto', display: 'block' }}
    />
  )
}

/** Marca sobre fundo escuro (menu lateral, cabecalho do formulario). */
export function MarcaClara({ altura = 20 }: { altura?: number }) {
  return (
    <span style={{ color: '#f5f3ee' }}>
      <Logo altura={altura} />
    </span>
  )
}
