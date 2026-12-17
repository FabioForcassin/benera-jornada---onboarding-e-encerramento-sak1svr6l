// Rotas internas do back-end (exigem login). Tudo que o dono opera.
//
// Runtime e goja: nenhuma funcao de topo enxerga o callback. Logica inline sempre.
// Pontuacao (BSE) e calculada aqui, no servidor, e nunca no navegador: numero que o
// cliente ve tem de sair de uma conta unica, senao duas telas mostram valores
// diferentes e nenhuma e confiavel.
routerAdd(
  'GET',
  '/backend/v1/jornada/projetos',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')

    let projetos = []
    try {
      projetos = $app.findRecordsByFilter('projeto_jornada', 'id != ""', '-updated', 300, 0)
    } catch (_) {}

    // rodadas por projeto e momento, para a tela saber o que ja foi aberto
    let rodadas = []
    try {
      rodadas = $app.findRecordsByFilter('pesquisa_rodada', 'id != ""', '-created', 500, 0)
    } catch (_) {}
    const mapa = {}
    for (let i = 0; i < rodadas.length; i++) {
      const r = rodadas[i]
      const k = r.getString('project_key') + '|' + r.getString('momento')
      mapa[k] = {
        id: r.id,
        status: r.getString('status'),
        momento: r.getString('momento'),
        aberta_em: r.getDateTime('aberta_em').string(),
      }
    }

    const lista = []
    for (let i = 0; i < projetos.length; i++) {
      const p = projetos[i]
      const key = p.getString('project_key')
      const ab = mapa[key + '|abertura'] || null
      const en = mapa[key + '|encerramento'] || null
      lista.push({
        id: p.id,
        project_key: key,
        name: p.getString('name'),
        client_name: p.getString('client_name'),
        service_type: p.getString('service_type'),
        stage: p.getString('stage'),
        owner_name: p.getString('owner_name'),
        origem: p.getString('origem'),
        ativo: p.getBool('ativo'),
        abertura: ab,
        encerramento: en,
      })
    }

    return e.json(200, { projetos: lista, total: lista.length })
  },
  $apis.requireAuth(),
)

// Cadastro manual de projeto (quando nao vem da Central) e edicao do espelho.
routerAdd(
  'POST',
  '/backend/v1/jornada/projetos',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const body = e.requestInfo().body || {}
    const key = String(body.project_key || '').trim()
    const nome = String(body.name || '').trim()
    if (!key || !nome) return e.badRequestError('project_key e name sao obrigatorios.')

    // project_key e identidade do projeto: duplicar partiria a serie historica
    let existente = null
    try {
      existente = $app.findFirstRecordByData('projeto_jornada', 'project_key', key)
    } catch (_) {}

    const col = $app.findCollectionByNameOrId('projeto_jornada')
    const rec = existente || new Record(col)
    rec.set('project_key', key)
    rec.set('name', nome)
    if (body.client_name !== undefined) rec.set('client_name', String(body.client_name || ''))
    if (body.service_type !== undefined) rec.set('service_type', String(body.service_type || ''))
    if (body.stage !== undefined) rec.set('stage', String(body.stage || ''))
    if (body.owner_name !== undefined) rec.set('owner_name', String(body.owner_name || ''))
    if (body.owner_email !== undefined) rec.set('owner_email', String(body.owner_email || ''))
    if (body.inicio) rec.set('inicio', String(body.inicio))
    if (body.fim) rec.set('fim', String(body.fim))
    if (body.observacao !== undefined) rec.set('observacao', String(body.observacao || ''))
    rec.set('origem', existente ? existente.getString('origem') : 'manual')
    rec.set('ativo', body.ativo === undefined ? true : !!body.ativo)
    $app.save(rec)
    return e.json(existente ? 200 : 201, { id: rec.id, project_key: key })
  },
  $apis.requireAuth(),
)

// Sincroniza da Benera Central por leitura. A direcao e MAO UNICA: Central -> aqui.
// Este sistema nunca escreve na Central. Se o projeto ja existe, atualiza o espelho;
// se nao existe, cria como origem=central.
routerAdd(
  'POST',
  '/backend/v1/jornada/sincronizar',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const body = e.requestInfo().body || {}
    const recebidos = body.projetos || []
    if (!recebidos.length) return e.json(200, { criados: 0, atualizados: 0, ignorados: 0 })

    const col = $app.findCollectionByNameOrId('projeto_jornada')
    let criados = 0
    let atualizados = 0
    let ignorados = 0
    for (let i = 0; i < recebidos.length; i++) {
      const p = recebidos[i] || {}
      const key = String(p.project_key || '').trim()
      const nome = String(p.name || p.titulo || '').trim()
      if (!key || !nome) {
        ignorados++
        continue
      }
      let rec = null
      try {
        rec = $app.findFirstRecordByData('projeto_jornada', 'project_key', key)
      } catch (_) {}
      const novo = !rec
      if (novo) rec = new Record(col)
      rec.set('project_key', key)
      rec.set('name', nome)
      rec.set('client_name', String(p.client_name || p.empresa || ''))
      rec.set('service_type', String(p.service_type || p.servico || ''))
      rec.set('stage', String(p.stage || p.etapa || ''))
      rec.set('owner_name', String(p.owner_name || p.responsavel || ''))
      rec.set('owner_email', String(p.owner_email || ''))
      rec.set('origem', p.origem || 'central')
      rec.set('ativo', p.ativo === undefined ? true : !!p.ativo)
      $app.save(rec)
      if (novo) criados++
      else atualizados++
    }
    return e.json(200, { criados: criados, atualizados: atualizados, ignorados: ignorados })
  },
  $apis.requireAuth(),
)

// Interlocutores de um projeto: quem recebe o link. O papel decide o que a pessoa ve.
routerAdd(
  'GET',
  '/backend/v1/jornada/projetos/{key}/interlocutores',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const key = String(e.request.pathValue('key') || '').trim()
    let lista = []
    try {
      lista = $app.findRecordsByFilter(
        'jornada_interlocutor',
        'project_key = {:k}',
        'created',
        200,
        0,
        { k: key },
      )
    } catch (_) {}
    const out = []
    for (let i = 0; i < lista.length; i++) {
      const r = lista[i]
      out.push({
        id: r.id,
        nome: r.getString('nome'),
        email: r.getString('email'),
        cargo: r.getString('cargo'),
        celular: r.getString('celular'),
        papel: r.getString('papel'),
        ativo: r.getBool('ativo'),
      })
    }
    return e.json(200, { project_key: key, interlocutores: out })
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/jornada/projetos/{key}/interlocutores',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const key = String(e.request.pathValue('key') || '').trim()
    const body = e.requestInfo().body || {}
    const nome = String(body.nome || '').trim()
    const email = String(body.email || '')
      .trim()
      .toLowerCase()
    if (!nome || !email) return e.badRequestError('nome e email sao obrigatorios.')
    if (email.indexOf('@') < 1) return e.badRequestError('email invalido.')

    // mesmo e-mail no mesmo projeto = mesma pessoa; nao duplica convite
    let rec = null
    try {
      const achados = $app.findRecordsByFilter(
        'jornada_interlocutor',
        'project_key = {:k} && email = {:m}',
        '',
        1,
        0,
        { k: key, m: email },
      )
      if (achados.length > 0) rec = achados[0]
    } catch (_) {}
    if (!rec) rec = new Record($app.findCollectionByNameOrId('jornada_interlocutor'))
    rec.set('project_key', key)
    rec.set('nome', nome)
    rec.set('email', email)
    rec.set('cargo', String(body.cargo || ''))
    rec.set('celular', String(body.celular || '').replace(/\D/g, ''))
    const papel = String(body.papel || 'gestor')
    if (['sponsor', 'gestor', 'usuario'].indexOf(papel) < 0) {
      return e.badRequestError('papel deve ser sponsor, gestor ou usuario.')
    }
    rec.set('papel', papel)
    rec.set('ativo', true)
    $app.save(rec)
    return e.json(201, { id: rec.id })
  },
  $apis.requireAuth(),
)

// Abre a rodada (manual, decisao do dono em 16/12) e ja cria os convites.
routerAdd(
  'POST',
  '/backend/v1/jornada/projetos/{key}/abrir',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const key = String(e.request.pathValue('key') || '').trim()
    const body = e.requestInfo().body || {}
    const momento = String(body.momento || 'encerramento')
    if (['abertura', 'encerramento'].indexOf(momento) < 0) {
      return e.badRequestError('momento deve ser abertura ou encerramento.')
    }

    let projeto = null
    try {
      projeto = $app.findFirstRecordByData('projeto_jornada', 'project_key', key)
    } catch (_) {}
    if (!projeto) return e.json(404, { erro: 'projeto_nao_encontrado' })

    // rodada aberta do mesmo momento nao se duplica: reabrir misturaria respondentes
    let aberta = null
    try {
      const achadas = $app.findRecordsByFilter(
        'pesquisa_rodada',
        'project_key = {:k} && momento = {:m} && status != "encerrada"',
        '-created',
        1,
        0,
        { k: key, m: momento },
      )
      if (achadas.length > 0) aberta = achadas[0]
    } catch (_) {}
    if (aberta) {
      return e.json(409, {
        erro: 'rodada_ja_aberta',
        rodada_id: aberta.id,
        mensagem: 'Ja existe uma rodada aberta deste momento. Encerre antes de abrir outra.',
      })
    }

    // interlocutores ativos viram convites
    let inter = []
    try {
      inter = $app.findRecordsByFilter(
        'jornada_interlocutor',
        'project_key = {:k} && ativo = true',
        'created',
        200,
        0,
        { k: key },
      )
    } catch (_) {}
    if (!inter.length) {
      return e.badRequestError(
        'Nenhum interlocutor cadastrado. Cadastre quem vai responder antes de abrir a rodada.',
      )
    }

    const colRodada = $app.findCollectionByNameOrId('pesquisa_rodada')
    const rodada = new Record(colRodada)
    rodada.set('project_key', key)
    rodada.set('project_name', projeto.getString('name'))
    rodada.set('client_name', projeto.getString('client_name'))
    rodada.set('momento', momento)
    rodada.set('instrumento_versao', 1)
    rodada.set('status', 'aberta')
    rodada.set('aberta_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
    rodada.set('criada_por', e.auth.getString('email') || e.auth.getString('name'))
    $app.save(rodada)

    const colConvite = $app.findCollectionByNameOrId('pesquisa_convite')
    const convites = []
    for (let i = 0; i < inter.length; i++) {
      const p = inter[i]
      const c = new Record(colConvite)
      c.set('rodada_id', rodada.id)
      // token: 24 hex. Sem uuid nativo no goja, duas fontes de entropia + tempo.
      const t =
        ($security.randomString(12) + Math.abs(Date.now() % 1e9).toString(36)).toLowerCase() +
        $security.randomString(6)
      c.set('codigo_convite', t)
      c.set('respondente_nome', p.getString('nome'))
      c.set('respondente_email', p.getString('email'))
      c.set('papel', p.getString('papel') || 'gestor')
      c.set('status', 'pendente')
      c.set('lembretes', 0)
      $app.save(c)
      convites.push({
        id: c.id,
        nome: p.getString('nome'),
        email: p.getString('email'),
        papel: p.getString('papel'),
        link: '/f/' + t,
        codigo_convite: t,
      })
    }

    return e.json(201, { rodada_id: rodada.id, convites: convites })
  },
  $apis.requireAuth(),
)

// Encerra a rodada a mao (o fechamento automatico acontece quando todos respondem).
routerAdd(
  'POST',
  '/backend/v1/jornada/rodadas/{id}/encerrar',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const id = String(e.request.pathValue('id') || '').trim()
    let rodada = null
    try {
      rodada = $app.findRecordById('pesquisa_rodada', id)
    } catch (_) {}
    if (!rodada) return e.json(404, { erro: 'rodada_nao_encontrada' })
    rodada.set('status', 'encerrada')
    rodada.set('encerrada_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
    $app.save(rodada)
    return e.json(200, { ok: true, rodada_id: id })
  },
  $apis.requireAuth(),
)

// Convites de uma rodada, com o link pronto para copiar.
routerAdd(
  'GET',
  '/backend/v1/jornada/rodadas/{id}',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const id = String(e.request.pathValue('id') || '').trim()
    let rodada = null
    try {
      rodada = $app.findRecordById('pesquisa_rodada', id)
    } catch (_) {}
    if (!rodada) return e.json(404, { erro: 'rodada_nao_encontrada' })

    let convs = []
    try {
      convs = $app.findRecordsByFilter('pesquisa_convite', 'rodada_id = {:r}', 'created', 300, 0, {
        r: id,
      })
    } catch (_) {}
    const lista = []
    for (let i = 0; i < convs.length; i++) {
      const c = convs[i]
      lista.push({
        id: c.id,
        nome: c.getString('respondente_nome'),
        email: c.getString('respondente_email'),
        papel: c.getString('papel'),
        status: c.getString('status'),
        lembretes: c.getInt('lembretes'),
        respondido_em: c.getDateTime('respondido_em').string(),
        link: '/f/' + c.getString('codigo_convite'),
        codigo_convite: c.getString('codigo_convite'),
      })
    }

    return e.json(200, {
      id: rodada.id,
      project_key: rodada.getString('project_key'),
      project_name: rodada.getString('project_name'),
      client_name: rodada.getString('client_name'),
      momento: rodada.getString('momento'),
      status: rodada.getString('status'),
      aberta_em: rodada.getDateTime('aberta_em').string(),
      convites: lista,
    })
  },
  $apis.requireAuth(),
)
