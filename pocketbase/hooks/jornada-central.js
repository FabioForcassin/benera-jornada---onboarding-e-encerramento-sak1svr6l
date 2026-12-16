// Integracao com a Benera Central — LEITURA apenas.
//
// Direcao do dado, decidida pelo dono em 16/12: a Central e a fonte, este sistema
// bebe dela. Este arquivo NUNCA escreve na Central: nem cria, nem muda etapa, nem
// encerra projeto. Se um dia precisar escrever, sera uma rota separada e explicita.
//
// Como fala: o MCP da Central (JSON-RPC sobre HTTP), com as ferramentas `listar_registros`
// e `ver_config_espaco`. A credencial vive em $secrets, nunca no codigo.
//
// Por que espelhar em vez de consultar a cada tela: se a Central cair ou a rede falhar,
// o painel e as rodadas continuam abrindo. O espelho guarda o essencial (chave, nome,
// cliente, etapa) + `origem` dizendo de onde veio.
routerAdd(
  'POST',
  '/backend/v1/jornada/sincronizar-central',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')

    const url = $secrets.get('CENTRAL_URL')
    const key = $secrets.get('CENTRAL_KEY')
    if (!url || !key) {
      return e.json(503, {
        erro: 'central_nao_configurada',
        mensagem: 'Falta a credencial da Benera Central. Configure CENTRAL_URL e CENTRAL_KEY.',
      })
    }

    // chama o MCP da Central
    let resposta = null
    try {
      const corpo = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'listar_registros', arguments: { espaco: 'projetos' } },
      })
      resposta = $http.send({
        url: url,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: corpo,
        timeout: 25,
      })
    } catch (err) {
      return e.json(502, {
        erro: 'central_indisponivel',
        mensagem: 'Nao consegui falar com a Benera Central agora.',
      })
    }

    if (!resposta || resposta.statusCode !== 200) {
      return e.json(502, {
        erro: 'central_indisponivel',
        status: resposta ? resposta.statusCode : 0,
        mensagem: 'A Benera Central respondeu com erro. Tente de novo em instantes.',
      })
    }

    // o MCP devolve o JSON como TEXTO dentro de result.content[0].text
    let dados = null
    try {
      const pacote = resposta.json
      const texto = pacote.result.content[0].text
      dados = JSON.parse(texto)
    } catch (err) {
      return e.json(502, {
        erro: 'central_formato',
        mensagem: 'A resposta da Central veio em formato inesperado.',
      })
    }

    const registros = dados.registros || []
    const col = $app.findCollectionByNameOrId('projeto_jornada')

    let criados = 0
    let atualizados = 0
    const vistos = {}
    const detalhes = []

    for (let i = 0; i < registros.length; i++) {
      const r = registros[i] || {}
      const keyProj = String(r.codigo || '').trim()
      const nome = String(r.titulo || '').trim()
      if (!keyProj || !nome) continue
      vistos[keyProj] = true

      let rec = null
      try {
        rec = $app.findFirstRecordByData('projeto_jornada', 'project_key', keyProj)
      } catch (_) {}
      const novo = !rec
      if (novo) rec = new Record(col)

      rec.set('project_key', keyProj)
      rec.set('name', nome)
      rec.set('client_name', String(r.empresa || ''))
      rec.set('service_type', String(r.servico || ''))
      rec.set('stage', String(r.etapa || ''))
      rec.set('owner_name', String(r.responsavel || ''))
      rec.set('origem', 'central')
      // projeto que veio da Central continua ativo mesmo que o espelho estivesse parado
      rec.set('ativo', true)
      $app.save(rec)
      if (novo) criados++
      else atualizados++
      detalhes.push({ project_key: keyProj, name: nome, novo: novo })
    }

    // NAO apagar o que sumiu da Central: projeto encerrado pode sair da lista de
    // ativos de la e ainda ter rodada aberta aqui. Marcar inativo e o correto.
    let inativados = 0
    let locais = []
    try {
      locais = $app.findRecordsByFilter('projeto_jornada', 'origem = "central"', '', 500, 0)
    } catch (_) {}
    for (let i = 0; i < locais.length; i++) {
      const p = locais[i]
      const k = p.getString('project_key')
      if (!vistos[k] && p.getBool('ativo')) {
        p.set('ativo', false)
        $app.save(p)
        inativados++
      }
    }

    return e.json(200, {
      ok: true,
      total_na_central: registros.length,
      criados: criados,
      atualizados: atualizados,
      inativados: inativados,
      projetos: detalhes,
    })
  },
  $apis.requireAuth(),
)

// Espelho do que existe aqui: usado pela tela para mostrar a origem e o estado.
routerAdd(
  'GET',
  '/backend/v1/jornada/central/status',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const url = $secrets.get('CENTRAL_URL')
    const key = $secrets.get('CENTRAL_KEY')
    let daCentral = 0
    let locais = 0
    try {
      const todos = $app.findRecordsByFilter('projeto_jornada', 'id != ""', '', 500, 0)
      for (let i = 0; i < todos.length; i++) {
        if (todos[i].getString('origem') === 'central') daCentral++
        else locais++
      }
    } catch (_) {}
    return e.json(200, {
      configurada: !!(url && key),
      projetos_da_central: daCentral,
      projetos_locais: locais,
    })
  },
  $apis.requireAuth(),
)

// ---------------------------------------------------------------- PAGINAS
// As duas paginas publicas, para o dono ver o que o cliente recebe antes de mandar.
// Nao cria rodada, nao grava nada: devolve a lista de itens como o cliente veria.
routerAdd(
  'GET',
  '/backend/v1/jornada/previa/{momento}/{papel}',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const momento = String(e.request.pathValue('momento') || 'encerramento').trim()
    const papel = String(e.request.pathValue('papel') || 'sponsor').trim()
    if (['abertura', 'encerramento'].indexOf(momento) < 0) {
      return e.badRequestError('momento deve ser abertura ou encerramento.')
    }

    let itens = []
    try {
      itens = $app.findRecordsByFilter(
        'pesquisa_item',
        'momento = {:m} && ativa = true',
        'ordem',
        200,
        0,
        { m: momento },
      )
    } catch (_) {}

    const lista = []
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i]
      const alvo = it.getString('papel_alvo')
      if (alvo && alvo !== papel) continue
      const cod = it.getString('codigo')
      if (cod === 'q01') continue
      // na previa, o condicional aparece com a chave ligada: e para VER o item, nao
      // para simular a logica. A condicao vai escrita na tela.
      lista.push({
        codigo: cod,
        pergunta: it.getString('pergunta'),
        ajuda: it.getString('ajuda'),
        tipo: it.getString('tipo'),
        dimensao: it.getString('dimensao'),
        opcoes: it.getString('opcoes'),
        rotulo_1: it.getString('rotulo_1'),
        rotulo_5: it.getString('rotulo_5'),
        obrigatoria: it.getBool('obrigatoria'),
        condicional: it.getString('condicional'),
        ordem: it.getInt('ordem'),
      })
    }

    const obrig = lista.filter((x) => x.obrigatoria && !x.condicional).length
    return e.json(200, {
      momento: momento,
      papel: papel,
      itens: lista,
      total_obrigatorias: obrig,
    })
  },
  $apis.requireAuth(),
)
