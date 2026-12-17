// Integracao com a Benera Central — LEITURA apenas.
//
// Direcao do dado, decidida pelo dono em 16/12: a Central e a fonte, este sistema bebe
// dela. Este arquivo NUNCA escreve na Central: nem cria, nem muda etapa, nem encerra.
//
// Como fala: o MCP da Central (JSON-RPC sobre HTTP), ferramenta `listar_registros`.
// A credencial vive em $secrets, nunca no codigo.
//
// LIÇÃO DE 16/12 (custou a instancia fora do ar por alguns minutos): `$http.send` e
// SINCRONO e bloqueante; usado num routerAdd ele travou o boot do backend e toda a API
// passou a responder 503. O caminho correto aqui e o `fetch` assincrono, com timeout.
// Nunca voltar a usar `$http.send` para chamada externa dentro de rota.
//
// Por que espelhar em vez de consultar a cada tela: se a Central cair ou a rede falhar,
// o painel e as rodadas continuam abrindo. O espelho guarda o essencial + `origem`.
routerAdd(
  'POST',
  '/backend/v1/jornada/sincronizar-central',
  async (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')

    const url = $secrets.get('CENTRAL_URL')
    const key = $secrets.get('CENTRAL_KEY')
    if (!url || !key) {
      return e.json(503, {
        erro: 'central_nao_configurada',
        mensagem: 'Falta a credencial da Benera Central.',
      })
    }

    // ---- chamada ao MCP da Central
    let pacote = null
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'listar_registros', arguments: { espaco: 'projetos' } },
        }),
        idleTimeout: 25,
      })
      if (!resp.ok) {
        return e.json(502, {
          erro: 'central_indisponivel',
          status: resp.status,
          mensagem: 'A Benera Central respondeu com erro.',
        })
      }
      pacote = await resp.json()
    } catch (err) {
      return e.json(502, {
        erro: 'central_indisponivel',
        mensagem: 'Nao consegui falar com a Benera Central agora.',
      })
    }

    // o MCP devolve o JSON como TEXTO dentro de result.content[0].text
    let dados = null
    try {
      dados = JSON.parse(pacote.result.content[0].text)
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
      rec.set('ativo', true)
      $app.save(rec)
      if (novo) criados++
      else atualizados++
      detalhes.push({ project_key: keyProj, name: nome, novo: novo })
    }

    // NAO apagar o que sumiu da Central: projeto encerrado pode sair da lista de ativos
    // de la e ainda ter rodada aberta aqui. Marcar inativo e o correto.
    let inativados = 0
    let locais = []
    try {
      locais = $app.findRecordsByFilter('projeto_jornada', 'origem = "central"', '', 500, 0)
    } catch (_) {}
    for (let i = 0; i < locais.length; i++) {
      const p = locais[i]
      if (!vistos[p.getString('project_key')] && p.getBool('ativo')) {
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
// A mesma logica de itens do formulario publico, mas para PREVIA: nao cria rodada,
// nao grava nada, nao consome convite. O dono ve o que o cliente vai receber.
//
// A PREVIA TEM DE DEVOLVER OS MESMOS CAMPOS DO FORMULARIO REAL. Em 16/12 ela nao
// devolvia `permite_na` e a tela de previa nunca desenhou o botao "nao sei" que o
// formulario ja tinha — o dono aprovou vendo uma peca e o cliente recebeu outra.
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
      // na previa o condicional aparece com a condicao escrita na tela: e para VER
      // o item, nao para simular a logica do questionario.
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
        invertida: it.getBool('invertida'),
        permite_na: it.getBool('permite_na'),
        rotulo_na: it.getString('rotulo_na'),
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
