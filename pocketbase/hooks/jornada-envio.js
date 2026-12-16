// Envio individual de links por e-mail.
// Escolho o projeto, marco os integrantes e o servidor manda um link por pessoa.
// Usa o mesmo mecanismo da abertura de rodada: convite com codigo_convite e link /f/:token.
// A rodada aberta do mesmo momento e reaproveitada; se nao houver, uma nova e criada.
// Quem ja tem convite nessa rodada recebe o mesmo link (nao duplica convite).

routerAdd(
  'POST',
  '/backend/v1/jornada/projetos/{key}/enviar-links',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const key = String(e.request.pathValue('key') || '').trim()
    const body = e.requestInfo().body || {}
    const momento = String(body.momento || 'encerramento')
    if (['abertura', 'encerramento'].indexOf(momento) < 0) {
      return e.badRequestError('momento deve ser abertura ou encerramento.')
    }
    const base = String(body.base || '')
      .trim()
      .replace(/\/+$/, '')
    if (!/^https?:\/\//.test(base)) return e.badRequestError('base do link invalida.')
    const ids = Array.isArray(body.ids) ? body.ids : []
    if (!ids.length) return e.badRequestError('Escolha pelo menos um integrante.')

    let projeto = null
    try {
      projeto = $app.findFirstRecordByData('projeto_jornada', 'project_key', key)
    } catch (_) {}
    if (!projeto) return e.json(404, { erro: 'projeto_nao_encontrado' })

    // so entram integrantes que pertencem a este projeto
    const escolhidos = []
    for (let i = 0; i < ids.length; i++) {
      try {
        const r = $app.findRecordById('jornada_interlocutor', String(ids[i]))
        if (r.getString('project_key') === key) escolhidos.push(r)
      } catch (_) {}
    }
    if (!escolhidos.length) {
      return e.badRequestError('Nenhum integrante deste projeto foi encontrado.')
    }

    // rodada aberta do momento, ou abre uma nova
    let rodada = null
    try {
      const achadas = $app.findRecordsByFilter(
        'pesquisa_rodada',
        'project_key = {:k} && momento = {:m} && status != "encerrada"',
        '-created',
        1,
        0,
        { k: key, m: momento },
      )
      if (achadas.length > 0) rodada = achadas[0]
    } catch (_) {}
    if (!rodada) {
      rodada = new Record($app.findCollectionByNameOrId('pesquisa_rodada'))
      rodada.set('project_key', key)
      rodada.set('project_name', projeto.getString('name'))
      rodada.set('client_name', projeto.getString('client_name'))
      rodada.set('momento', momento)
      rodada.set('instrumento_versao', 1)
      rodada.set('status', 'aberta')
      rodada.set('aberta_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
      rodada.set('criada_por', e.auth.getString('email') || e.auth.getString('name'))
      $app.save(rodada)
    }

    // convites que ja existem nesta rodada, por e-mail
    const porEmail = {}
    try {
      const existentes = $app.findRecordsByFilter(
        'pesquisa_convite',
        'rodada_id = {:r}',
        'created',
        300,
        0,
        { r: rodada.id },
      )
      for (let i = 0; i < existentes.length; i++) {
        porEmail[existentes[i].getString('respondente_email')] = existentes[i]
      }
    } catch (_) {}

    const colConvite = $app.findCollectionByNameOrId('pesquisa_convite')
    const remetente = $app.settings().meta
    const nomeProjeto = projeto.getString('name')
    const nomePesquisa = momento === 'abertura' ? 'onboarding' : 'encerramento'
    const enviados = []
    for (let i = 0; i < escolhidos.length; i++) {
      const p = escolhidos[i]
      const email = p.getString('email')
      let c = porEmail[email] || null
      if (!c) {
        c = new Record(colConvite)
        c.set('rodada_id', rodada.id)
        c.set('codigo_convite', $security.randomString(32))
        c.set('respondente_nome', p.getString('nome'))
        c.set('respondente_email', email)
        c.set('papel', p.getString('papel') || 'gestor')
        c.set('status', 'pendente')
        c.set('lembretes', 0)
        $app.save(c)
        porEmail[email] = c
      }
      const link = base + '/f/' + c.getString('codigo_convite')
      const nome = p.getString('nome')
      let ok = true
      let erro = ''
      try {
        const msg = new MailerMessage({
          from: { address: remetente.senderAddress, name: remetente.senderName },
          to: [{ address: email }],
          subject: 'Pesquisa de ' + nomePesquisa + ' — ' + nomeProjeto,
          html:
            '<p>Olá, ' +
            nome +
            '.</p><p>Sua participação na pesquisa de ' +
            nomePesquisa +
            ' do projeto ' +
            nomeProjeto +
            ' é importante. Seu link é pessoal, não repasse.</p>' +
            '<p><a href="' +
            link +
            '">Responder a pesquisa</a></p><p>' +
            link +
            '</p>',
          text:
            'Olá, ' +
            nome +
            '. Sua participação na pesquisa de ' +
            nomePesquisa +
            ' do projeto ' +
            nomeProjeto +
            ' é importante. Seu link é pessoal, não repasse: ' +
            link,
        })
        $app.newMailClient().send(msg)
      } catch (err) {
        ok = false
        erro = String((err && err.message) || err)
      }
      enviados.push({
        id: c.id,
        nome: nome,
        email: email,
        link: link,
        enviado: ok,
        erro: erro,
      })
    }

    return e.json(200, { rodada_id: rodada.id, enviados: enviados })
  },
  $apis.requireAuth(),
)
