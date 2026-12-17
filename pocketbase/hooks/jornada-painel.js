// Motor de pontuacao e painel.
//
// BSE = 0,30 x Valor + 0,30 x Tecnica + 0,25 x Conducao + 0,15 x Prazo.
// Escalas 1-5 normalizadas para 0-100: (v-1)/4*100. Item invertido (CES) e espelhado
// (6-v): esforco alto e sinal ruim, nao bom.
//
// REGRA QUE NAO SE NEGOCIA: a conta so sai quando VALOR e TECNICA existem. Falta de
// dado NAO e zero — bloco sem resposta fica fora da media e o projeto e marcado
// incompleto. Zero silencioso faria um projeto sem resposta parecer pessimo.
//
// A media por dimensao e a media das respostas validas daquela dimensao; itens de
// dimensao 'aberto', 'contexto' e 'nps' nao entram na conta do BSE (NPS tem regua
// propria 0-10).
//
// 16/12: o comentario livre de cada bloco (comentario_1..4) NUNCA entrou na conta
// porque nao tem item no instrumento — e por isso nao pode ser filtrado junto. Ele e
// capturado antes do filtro de metadados e devolvido em `comentarios`.
routerAdd(
  'GET',
  '/backend/v1/jornada/painel',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')

    let q = null
    try {
      q = e.request.url.query()
    } catch (_) {}
    let fMomento = ''
    let fRodada = ''
    if (q) {
      fMomento = (q.get('momento') || '').trim()
      fRodada = (q.get('rodada') || '').trim()
    }

    // ---- rodadas do escopo
    let filtro = 'id != ""'
    const params = {}
    if (fRodada) {
      filtro = 'id = {:r}'
      params.r = fRodada
    } else if (fMomento) {
      filtro = 'momento = {:m}'
      params.m = fMomento
    }
    let rodadas = []
    try {
      rodadas = $app.findRecordsByFilter('pesquisa_rodada', filtro, '-created', 300, 0, params)
    } catch (_) {}

    // ---- itens, para saber dimensao e inversao
    let itens = []
    try {
      itens = $app.findRecordsByFilter('pesquisa_item', 'id != ""', 'ordem', 300, 0)
    } catch (_) {}
    const meta = {}
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i]
      meta[it.getString('codigo')] = {
        dimensao: it.getString('dimensao'),
        tipo: it.getString('tipo'),
        invertida: it.getBool('invertida'),
      }
    }

    const rodadaIds = {}
    for (let i = 0; i < rodadas.length; i++) rodadaIds[rodadas[i].id] = rodadas[i]

    // ---- convites e respostas do escopo
    let convites = []
    try {
      convites = $app.findRecordsByFilter('pesquisa_convite', 'id != ""', '-created', 800, 0)
    } catch (_) {}
    const convDoEscopo = []
    for (let i = 0; i < convites.length; i++) {
      if (rodadaIds[convites[i].getString('rodada_id')]) convDoEscopo.push(convites[i])
    }

    const idsConvite = {}
    for (let i = 0; i < convDoEscopo.length; i++) idsConvite[convDoEscopo[i].id] = true

    let respostas = []
    try {
      respostas = $app.findRecordsByFilter('pesquisa_resposta', 'id != ""', '-created', 2000, 0)
    } catch (_) {}
    const porConvite = {}
    for (let i = 0; i < respostas.length; i++) {
      const r = respostas[i]
      const cid = r.getString('convite_id')
      if (!idsConvite[cid]) continue
      if (!porConvite[cid]) porConvite[cid] = {}
      porConvite[cid][r.getString('codigo')] = r
    }

    // ---- por rodada: BSE, NPS e dimensoes
    const porRodada = []
    const dimsAcum = {}
    let npsSoma = 0
    let npsQtd = 0
    let bseSoma = 0
    let bseQtd = 0

    for (let i = 0; i < rodadas.length; i++) {
      const rd = rodadas[i]
      const resp = []
      for (let j = 0; j < convDoEscopo.length; j++) {
        const c = convDoEscopo[j]
        if (c.getString('rodada_id') === rd.id) resp.push(c)
      }

      const soma = {}
      const conta = {}
      let npsR = 0
      let npsN = 0
      const motivos = []
      const abertos = []
      const comentarios = []
      const caixaGeral = []
      let senR = 0
      let senN = 0

      for (let j = 0; j < resp.length; j++) {
        const c = resp[j]
        const mapa = porConvite[c.id] || {}
        const codigos = Object.keys(mapa)
        for (let k = 0; k < codigos.length; k++) {
          const cod = codigos[k]
          const r = mapa[cod]
          const txt = r.getString('valor_texto')

          // ---- comentario livre do bloco: NAO tem item no instrumento, entao precisa
          // ser lido ANTES do filtro de metadados, senao some sem aviso.
          if (cod.indexOf('comentario_') === 0) {
            if (txt && txt.length > 0) {
              comentarios.push({
                bloco: parseInt(cod.replace('comentario_', ''), 10) || 0,
                quem: c.getString('respondente_nome'),
                texto: txt,
              })
            }
            continue
          }

          // ---- caixa geral do ultimo bloco: tambem nao tem item no instrumento
          if (cod === 'geral') {
            if (txt && txt.length > 0) {
              caixaGeral.push({ quem: c.getString('respondente_nome'), texto: txt })
            }
            continue
          }

          const m = meta[cod]
          if (!m) continue
          const esc = r.getInt('valor_escala')

          if (m.dimensao === 'nps' && m.tipo === 'escala10' && esc >= 0) {
            npsR += esc
            npsN++
            npsSoma += esc
            npsQtd++
          }
          if (cod === 'q02b' && txt) {
            motivos.push({ quem: c.getString('respondente_nome'), texto: txt })
          }
          if ((m.dimensao === 'aberto' || cod === 'q14') && txt) {
            abertos.push({ codigo: cod, quem: c.getString('respondente_nome'), texto: txt })
          }
          // SENIORIDADE DA ALOCACAO (q12b): sinal de desenho de time, nao nota de
          // pessoa — por isso e media propria, fora do BSE.
          if (cod === 'q12b' && esc >= 1 && esc <= 5) {
            senR += esc
            senN++
          }

          if (m.tipo === 'escala5' && esc >= 1 && esc <= 5) {
            const dim = m.dimensao
            if (!soma[dim]) {
              soma[dim] = 0
              conta[dim] = 0
            }
            const v = m.invertida ? 6 - esc : esc
            soma[dim] += v
            conta[dim]++
            if (!dimsAcum[dim]) {
              dimsAcum[dim] = { soma: 0, n: 0 }
            }
            dimsAcum[dim].soma += v
            dimsAcum[dim].n++
          }
        }
      }

      const dim = {}
      const nomes = Object.keys(soma)
      for (let k = 0; k < nomes.length; k++) {
        const d = nomes[k]
        dim[d] = Math.round(((soma[d] / conta[d] - 1) / 4) * 1000) / 10
      }

      // BSE: exige valor E tecnica. Sem os dois, nao inventa numero.
      let bse = null
      const temValor = dim.valor !== undefined && dim.valor !== null
      const temTecnica = dim.tecnica !== undefined && dim.tecnica !== null
      if (temValor && temTecnica) {
        const cond = dim.conducao === undefined ? null : dim.conducao
        const prazo = dim.prazo === undefined ? null : dim.prazo
        // dimensao ausente entra com o peso proporcional redistribuido, nao com zero
        const pesos = { valor: 0.3, tecnica: 0.3, conducao: 0.25, prazo: 0.15 }
        let total = 0
        let somaPeso = 0
        total += dim.valor * pesos.valor
        somaPeso += pesos.valor
        total += dim.tecnica * pesos.tecnica
        somaPeso += pesos.tecnica
        if (cond !== null) {
          total += cond * pesos.conducao
          somaPeso += pesos.conducao
        }
        if (prazo !== null) {
          total += prazo * pesos.prazo
          somaPeso += pesos.prazo
        }
        bse = Math.round((total / somaPeso) * 10) / 10
        bseSoma += bse
        bseQtd++
      }

      const npsRodada = npsN > 0 ? Math.round((npsR / npsN) * 10) / 10 : null

      let respondidos = 0
      for (let j = 0; j < resp.length; j++) {
        if (resp[j].getString('status') === 'respondido') respondidos++
      }

      porRodada.push({
        rodada_id: rd.id,
        project_key: rd.getString('project_key'),
        project_name: rd.getString('project_name'),
        client_name: rd.getString('client_name'),
        momento: rd.getString('momento'),
        status: rd.getString('status'),
        convites: resp.length,
        respondidos: respondidos,
        pendentes: resp.length - respondidos,
        bse: bse,
        incompleto: !(temValor && temTecnica),
        nps: npsRodada,
        dimensoes: dim,
        motivos: motivos.slice(0, 20),
        abertos: abertos.slice(0, 20),
        comentarios: comentarios.slice(0, 20),
        caixa_geral: caixaGeral.slice(0, 20),
        senioridade: senN > 0 ? Math.round((senR / senN) * 100) / 100 : null,
        consentimentos: {
          contato: resp.filter((c) => c.getBool('consent_contato')).length,
          depoimento: resp.filter((c) => c.getBool('consent_depoimento')).length,
          publicacao: resp.filter((c) => c.getBool('consent_publicacao')).length,
          total: resp.length,
        },
      })
    }

    // ---- agregados gerais
    const dimsFinais = {}
    const nomesDim = Object.keys(dimsAcum)
    for (let i = 0; i < nomesDim.length; i++) {
      const d = nomesDim[i]
      dimsFinais[d] = Math.round(((dimsAcum[d].soma / dimsAcum[d].n - 1) / 4) * 1000) / 10
    }

    // NPS oficial: promotores (9-10) menos detratores (0-6), sobre o total de notas
    let promotores = 0
    let detratores = 0
    let neutros = 0
    for (let j = 0; j < convDoEscopo.length; j++) {
      const mapa = porConvite[convDoEscopo[j].id] || {}
      const r = mapa['q02']
      if (!r) continue
      const v = r.getInt('valor_escala')
      if (v >= 9) promotores++
      else if (v <= 6) detratores++
      else neutros++
    }
    const totalNotas = promotores + detratores + neutros
    const nps =
      totalNotas > 0 ? Math.round(((promotores - detratores) / totalNotas) * 1000) / 10 : null

    // ---- senioridade da alocacao (q12b), media separada
    let senSoma = 0
    let senN = 0
    for (let j = 0; j < convDoEscopo.length; j++) {
      const mapa = porConvite[convDoEscopo[j].id] || {}
      const r = mapa['q12b']
      if (!r) continue
      const v = r.getInt('valor_escala')
      if (v >= 1 && v <= 5) {
        senSoma += v
        senN++
      }
    }
    const senioridade = senN > 0 ? Math.round((senSoma / senN) * 100) / 100 : null

    // ---- tratativas
    let trats = []
    try {
      trats = $app.findRecordsByFilter('pesquisa_tratativa', 'id != ""', '-created', 300, 0)
    } catch (_) {}
    const tratativas = []
    for (let i = 0; i < trats.length; i++) {
      const t = trats[i]
      tratativas.push({
        id: t.id,
        project_key: t.getString('project_key'),
        tipo: t.getString('tipo'),
        descricao: t.getString('descricao'),
        responsavel: t.getString('responsavel'),
        prazo: t.getDateTime('prazo').string(),
        status: t.getString('status'),
        resultado: t.getString('resultado'),
      })
    }

    return e.json(200, {
      totais: {
        rodadas: porRodada.length,
        convites: convDoEscopo.length,
        respondidos: convDoEscopo.filter((c) => c.getString('status') === 'respondido').length,
        nps: nps,
        nps_media: npsQtd > 0 ? Math.round((npsSoma / npsQtd) * 10) / 10 : null,
        bse_medio: bseQtd > 0 ? Math.round((bseSoma / bseQtd) * 10) / 10 : null,
        senioridade: senioridade,
        promotores: promotores,
        neutros: neutros,
        detratores: detratores,
      },
      dimensoes: dimsFinais,
      rodadas: porRodada,
      tratativas: tratativas,
      pesos: { valor: 0.3, tecnica: 0.3, conducao: 0.25, prazo: 0.15 },
      nota_metodo:
        'BSE exige Valor e Tecnica para existir; dimensao ausente redistribui o peso, nunca entra como zero. Item invertido (esforco) e espelhado antes da media.',
    })
  },
  $apis.requireAuth(),
)

// Tratativa: o que fazer com o que nao funcionou. Sem isso o painel mostra o
// problema e ninguem responde por ele.
routerAdd(
  'POST',
  '/backend/v1/jornada/tratativa',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const body = e.requestInfo().body || {}
    const desc = String(body.descricao || '').trim()
    if (!desc) return e.badRequestError('descricao e obrigatoria.')
    const col = $app.findCollectionByNameOrId('pesquisa_tratativa')
    const rec = new Record(col)
    rec.set('project_key', String(body.project_key || ''))
    rec.set('rodada_id', String(body.rodada_id || ''))
    rec.set('codigo', String(body.codigo || ''))
    rec.set('tipo', String(body.tipo || 'correcao'))
    rec.set('descricao', desc)
    rec.set('responsavel', String(body.responsavel || ''))
    if (body.prazo) rec.set('prazo', String(body.prazo))
    rec.set('status', String(body.status || 'aberta'))
    $app.save(rec)
    return e.json(201, { id: rec.id })
  },
  $apis.requireAuth(),
)

routerAdd(
  'POST',
  '/backend/v1/jornada/tratativa/{id}',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const id = String(e.request.pathValue('id') || '').trim()
    let rec = null
    try {
      rec = $app.findRecordById('pesquisa_tratativa', id)
    } catch (_) {}
    if (!rec) return e.json(404, { erro: 'tratativa_nao_encontrada' })
    const body = e.requestInfo().body || {}
    if (body.status !== undefined) rec.set('status', String(body.status))
    if (body.resultado !== undefined) rec.set('resultado', String(body.resultado))
    if (body.responsavel !== undefined) rec.set('responsavel', String(body.responsavel))
    if (body.prazo !== undefined) rec.set('prazo', String(body.prazo))
    $app.save(rec)
    return e.json(200, { ok: true, id: rec.id })
  },
  $apis.requireAuth(),
)

// Instrumento: o dono edita as perguntas sem precisar de codigo novo.
routerAdd(
  'GET',
  '/backend/v1/jornada/instrumento',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    let itens = []
    try {
      itens = $app.findRecordsByFilter('pesquisa_item', 'id != ""', 'momento,ordem', 300, 0)
    } catch (_) {}
    const out = []
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i]
      out.push({
        id: it.id,
        codigo: it.getString('codigo'),
        momento: it.getString('momento'),
        pergunta: it.getString('pergunta'),
        ajuda: it.getString('ajuda'),
        dimensao: it.getString('dimensao'),
        tipo: it.getString('tipo'),
        opcoes: it.getString('opcoes'),
        rotulo_1: it.getString('rotulo_1'),
        rotulo_5: it.getString('rotulo_5'),
        papel_alvo: it.getString('papel_alvo'),
        condicional: it.getString('condicional'),
        ordem: it.getInt('ordem'),
        obrigatoria: it.getBool('obrigatoria'),
        invertida: it.getBool('invertida'),
        permite_na: it.getBool('permite_na'),
        rotulo_na: it.getString('rotulo_na'),
        ativa: it.getBool('ativa'),
      })
    }
    return e.json(200, { itens: out, total: out.length })
  },
  $apis.requireAuth(),
)

routerAdd(
  'PATCH',
  '/backend/v1/jornada/instrumento/{codigo}',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const codigo = String(e.request.pathValue('codigo') || '').trim()
    const body = e.requestInfo().body || {}
    let rec = null
    try {
      rec = $app.findFirstRecordByData('pesquisa_item', 'codigo', codigo)
    } catch (_) {}
    if (!rec) return e.json(404, { erro: 'item_nao_encontrado' })

    // Mudar a REDACAO de um item que ja tem resposta criaria serie historica falsa:
    // a resposta antiga continua gravada com o codigo, mas o texto que a pessoa leu
    // era outro. Nesse caso, so permite se o dono confirmar explicitamente.
    let temResposta = false
    try {
      const r = $app.findRecordsByFilter('pesquisa_resposta', 'codigo = {:c}', '', 1, 0, {
        c: codigo,
      })
      temResposta = r.length > 0
    } catch (_) {}
    const mexeuRedacao =
      body.pergunta !== undefined && String(body.pergunta) !== rec.getString('pergunta')
    if (temResposta && mexeuRedacao && !body.confirmar_historico) {
      return e.json(409, {
        erro: 'item_com_resposta',
        mensagem:
          'Este item ja tem resposta. Mudar a redacao quebra a comparacao com o passado. Envie confirmar_historico=true para assumir, ou crie um item novo com outro codigo.',
      })
    }

    if (body.pergunta !== undefined) rec.set('pergunta', String(body.pergunta))
    if (body.ajuda !== undefined) rec.set('ajuda', String(body.ajuda))
    if (body.dimensao !== undefined) rec.set('dimensao', String(body.dimensao))
    if (body.tipo !== undefined) rec.set('tipo', String(body.tipo))
    if (body.opcoes !== undefined) rec.set('opcoes', String(body.opcoes))
    if (body.rotulo_1 !== undefined) rec.set('rotulo_1', String(body.rotulo_1))
    if (body.rotulo_5 !== undefined) rec.set('rotulo_5', String(body.rotulo_5))
    if (body.papel_alvo !== undefined) rec.set('papel_alvo', String(body.papel_alvo))
    if (body.condicional !== undefined) rec.set('condicional', String(body.condicional))
    if (body.ordem !== undefined) rec.set('ordem', Number(body.ordem))
    if (body.obrigatoria !== undefined) rec.set('obrigatoria', !!body.obrigatoria)
    if (body.invertida !== undefined) rec.set('invertida', !!body.invertida)
    if (body.permite_na !== undefined) rec.set('permite_na', !!body.permite_na)
    if (body.rotulo_na !== undefined) rec.set('rotulo_na', String(body.rotulo_na))
    if (body.ativa !== undefined) rec.set('ativa', !!body.ativa)
    rec.set('versao', rec.getInt('versao') + 1)
    $app.save(rec)
    return e.json(200, { ok: true, codigo: codigo, versao: rec.getInt('versao') })
  },
  $apis.requireAuth(),
)
