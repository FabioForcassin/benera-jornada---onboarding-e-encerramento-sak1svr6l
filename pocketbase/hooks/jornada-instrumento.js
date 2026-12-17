// Instrumento — incluir e excluir perguntas.
//
// O dono pediu (16/12) que o instrumento fosse flexível: editar já existia, agora também
// incluir e excluir, nas duas pesquisas (abertura e encerramento).
//
// DUAS REGRAS QUE NÃO SE NEGOCIAM:
//
// 1. O CÓDIGO (q02, a01) é a âncora da pontuação — a resposta é gravada por código, não
//    por texto. Então ele é gerado AQUI, nunca digitado: prefixo do momento + próximo
//    número livre. Um código duplicado ou inventado quebraria a conta de rodadas antigas.
//
// 2. PERGUNTA JÁ RESPONDIDA NÃO SE APAGA. Apagar deixaria a resposta órfã e mudaria
//    retroativamente o BSE de uma rodada que o dono já leu. Nesse caso o item vira
//    inativo: sai da pesquisa daqui pra frente e o histórico continua fechando.
routerAdd(
  'POST',
  '/backend/v1/jornada/instrumento',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const body = e.requestInfo().body || {}
    const momento = String(body.momento || 'encerramento')
    if (['abertura', 'encerramento'].indexOf(momento) < 0) {
      return e.badRequestError('momento deve ser abertura ou encerramento.')
    }
    const pergunta = String(body.pergunta || '').trim()
    if (!pergunta) return e.badRequestError('A pergunta nao pode ficar vazia.')
    const tipo = String(body.tipo || 'texto')
    if (['escala5', 'escala10', 'texto', 'opcao', 'sim_nao'].indexOf(tipo) < 0) {
      return e.badRequestError('tipo invalido.')
    }
    if (tipo === 'opcao' && !String(body.opcoes || '').trim()) {
      return e.badRequestError('Pergunta de opcao precisa das opcoes separadas por |.')
    }

    // proximo codigo livre do momento
    let existentes = []
    try {
      existentes = $app.findRecordsByFilter('pesquisa_item', 'momento = {:m}', '', 300, 0, {
        m: momento,
      })
    } catch (_) {}
    const ocupados = {}
    let maiorOrdem = 0
    for (let i = 0; i < existentes.length; i++) {
      ocupados[existentes[i].getString('codigo')] = true
      const o = existentes[i].getInt('ordem')
      if (o > maiorOrdem) maiorOrdem = o
    }
    const prefixo = momento === 'abertura' ? 'a' : 'q'
    let n = 1
    let codigo = ''
    let achou = false
    while (n <= 999) {
      const tentativa = prefixo + (n < 10 ? '0' + n : String(n))
      if (!ocupados[tentativa]) {
        codigo = tentativa
        achou = true
        break
      }
      n++
    }
    if (!achou) return e.json(500, { erro: 'sem_codigo_livre' })

    const rec = new Record($app.findCollectionByNameOrId('pesquisa_item'))
    rec.set('codigo', codigo)
    rec.set('momento', momento)
    rec.set('pergunta', pergunta)
    rec.set('ajuda', String(body.ajuda || ''))
    rec.set('dimensao', String(body.dimensao || 'aberto'))
    rec.set('tipo', tipo)
    rec.set('opcoes', String(body.opcoes || ''))
    rec.set('rotulo_1', String(body.rotulo_1 || ''))
    rec.set('rotulo_5', String(body.rotulo_5 || ''))
    rec.set('papel_alvo', String(body.papel_alvo || ''))
    rec.set('condicional', String(body.condicional || ''))
    // item novo entra no fim da lista, nao no meio
    rec.set('ordem', Number(body.ordem) || maiorOrdem + 1)
    rec.set('obrigatoria', body.obrigatoria === undefined ? false : !!body.obrigatoria)
    rec.set('invertida', !!body.invertida)
    rec.set('permite_na', body.permite_na === undefined ? false : !!body.permite_na)
    rec.set('rotulo_na', String(body.rotulo_na || 'Não sei / não se aplica'))
    rec.set('ativa', true)
    rec.set('versao', 1)
    $app.save(rec)

    return e.json(201, { id: rec.id, codigo: codigo })
  },
  $apis.requireAuth(),
)

routerAdd(
  'DELETE',
  '/backend/v1/jornada/instrumento/{codigo}',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const codigo = String(e.request.pathValue('codigo') || '').trim()
    let rec = null
    try {
      rec = $app.findFirstRecordByData('pesquisa_item', 'codigo', codigo)
    } catch (_) {}
    if (!rec) return e.json(404, { erro: 'item_nao_encontrado' })

    let respostas = 0
    try {
      const r = $app.findRecordsByFilter('pesquisa_resposta', 'codigo = {:c}', '', 1, 0, {
        c: codigo,
      })
      respostas = r.length
    } catch (_) {}

    if (respostas > 0) {
      // nao apaga: desativa. Preserva a conta das rodadas ja respondidas.
      rec.set('ativa', false)
      $app.save(rec)
      return e.json(200, {
        ok: true,
        desativado: true,
        mensagem:
          'Este item já tem resposta em rodada anterior. Ele saiu da pesquisa, mas o registro ficou para não alterar as notas já calculadas.',
      })
    }

    $app.delete(rec)
    return e.json(200, { ok: true, desativado: false })
  },
  $apis.requireAuth(),
)

// Reativar um item que foi desativado por ter resposta.
routerAdd(
  'POST',
  '/backend/v1/jornada/instrumento/{codigo}/reativar',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const codigo = String(e.request.pathValue('codigo') || '').trim()
    let rec = null
    try {
      rec = $app.findFirstRecordByData('pesquisa_item', 'codigo', codigo)
    } catch (_) {}
    if (!rec) return e.json(404, { erro: 'item_nao_encontrado' })
    rec.set('ativa', true)
    $app.save(rec)
    return e.json(200, { ok: true, codigo: codigo })
  },
  $apis.requireAuth(),
)

// Reordenar: move um item para cima ou para baixo trocando a ordem com o vizinho.
// Ordem é o que define a sequência na página do cliente.
routerAdd(
  'POST',
  '/backend/v1/jornada/instrumento/{codigo}/mover',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const codigo = String(e.request.pathValue('codigo') || '').trim()
    const body = e.requestInfo().body || {}
    const direcao = String(body.direcao || '')
    if (direcao !== 'sobe' && direcao !== 'desce') {
      return e.badRequestError('direcao deve ser sobe ou desce.')
    }

    let rec = null
    try {
      rec = $app.findFirstRecordByData('pesquisa_item', 'codigo', codigo)
    } catch (_) {}
    if (!rec) return e.json(404, { erro: 'item_nao_encontrado' })
    const momento = rec.getString('momento')

    let lista = []
    try {
      lista = $app.findRecordsByFilter('pesquisa_item', 'momento = {:m}', 'ordem', 300, 0, {
        m: momento,
      })
    } catch (_) {}
    if (lista.length < 2) return e.json(200, { ok: true, mudou: false })

    let pos = -1
    for (let i = 0; i < lista.length; i++) {
      if (lista[i].id === rec.id) pos = i
    }
    if (pos < 0) return e.json(404, { erro: 'item_nao_encontrado' })
    const alvo = direcao === 'sobe' ? pos - 1 : pos + 1
    if (alvo < 0 || alvo >= lista.length) return e.json(200, { ok: true, mudou: false })

    // reescreve a ordem da faixa inteira: assim nunca sobram ordens repetidas
    const a = rec.getInt('ordem')
    const b = lista[alvo].getInt('ordem')
    rec.set('ordem', b)
    lista[alvo].set('ordem', a)
    $app.save(rec)
    $app.save(lista[alvo])
    return e.json(200, { ok: true, mudou: true })
  },
  $apis.requireAuth(),
)
