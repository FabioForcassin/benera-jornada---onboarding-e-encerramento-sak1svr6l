// Contexto de abertura — os tres consentimentos e o papel declarado.
//
// Ficam no CONVITE, nao na resposta: consentimento e dado da pessoa e do convite, nao uma
// pergunta do instrumento — assim sobrevive a mudanca do instrumento e nao entra na conta
// do BSE. A rota e publica (o respondente nao tem login); a credencial e o token do link,
// igual ao resto do formulario publico.
routerAdd('POST', '/public/jornada/{token}/contexto', (e) => {
  const token = String(e.request.pathValue('token') || '').trim()
  if (!token || token.length < 8) return e.json(404, { erro: 'link_invalido' })

  let convite = null
  try {
    convite = $app.findFirstRecordByData('pesquisa_convite', 'codigo_convite', token)
  } catch (_) {}
  if (!convite) return e.json(404, { erro: 'link_invalido' })

  let rodada = null
  try {
    rodada = $app.findRecordById('pesquisa_rodada', convite.getString('rodada_id'))
  } catch (_) {}
  if (rodada && rodada.getString('status') === 'encerrada') {
    return e.json(410, { erro: 'rodada_encerrada' })
  }

  const body = e.requestInfo().body || {}

  // consentimento e opt-in: so grava quando vem marcado. Nunca herda o do convite anterior.
  convite.set('consent_contato', !!body.consent_contato)
  convite.set('consent_depoimento', !!body.consent_depoimento)
  convite.set('consent_publicacao', !!body.consent_publicacao)

  const papel = String(body.papel_declarado || '').trim()
  if (papel) {
    if (['sponsor', 'gestor', 'usuario'].indexOf(papel) < 0) {
      return e.badRequestError('papel_declarado invalido.')
    }
    convite.set('papel_declarado', papel)
  }
  convite.set('contexto_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
  $app.save(convite)

  return e.json(200, {
    ok: true,
    consent_contato: convite.getBool('consent_contato'),
    consent_depoimento: convite.getBool('consent_depoimento'),
    consent_publicacao: convite.getBool('consent_publicacao'),
    papel_declarado: convite.getString('papel_declarado'),
  })
})

// Leitura do contexto para a tela: separado do GET principal para o formulario de abertura
// poder recarregar so isto. Mesma credencial: o token.
routerAdd('GET', '/public/jornada/{token}/contexto', (e) => {
  const token = String(e.request.pathValue('token') || '').trim()
  if (!token || token.length < 8) return e.json(404, { erro: 'link_invalido' })
  let convite = null
  try {
    convite = $app.findFirstRecordByData('pesquisa_convite', 'codigo_convite', token)
  } catch (_) {}
  if (!convite) return e.json(404, { erro: 'link_invalido' })
  return e.json(200, {
    consent_contato: convite.getBool('consent_contato'),
    consent_depoimento: convite.getBool('consent_depoimento'),
    consent_publicacao: convite.getBool('consent_publicacao'),
    papel_declarado: convite.getString('papel_declarado'),
    contexto_em: convite.getString('contexto_em'),
  })
})
