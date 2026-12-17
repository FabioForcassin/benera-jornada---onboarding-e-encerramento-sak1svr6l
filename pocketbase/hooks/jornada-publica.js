// Rotas PUBLICAS do formulario (sem login).
//
// O respondente e C-level de cliente: nao cria conta, nao faz login. O
// `codigo_convite` no link E a credencial, exatamente como o projeto_portal da
// Benera Central. Por isso estas duas rotas ficam fora de requireAuth.
//
// Regra de ouro: a resposta so pode entrar pelo convite que a gerou. O servidor
// ignora qualquer project_key vindo do corpo do pedido — ele le do convite. Se
// confiasse no corpo, um link vazado viraria escrito em qualquer projeto.
//
// Runtime e goja: NAO existe funcao de topo visivel dentro de routerAdd. Toda a
// logica fica inline, e bibliotecas do Node nao estao disponiveis.
routerAdd('GET', '/public/jornada/{token}', (e) => {
  const token = String(e.request.pathValue('token') || '').trim()
  if (!token || token.length < 8) return e.json(404, { erro: 'link_invalido' })

  // 1) convite
  let convite = null
  try {
    convite = $app.findFirstRecordByData('pesquisa_convite', 'codigo_convite', token)
  } catch (_) {}
  if (!convite) return e.json(404, { erro: 'link_invalido' })

  // 2) rodada
  let rodada = null
  try {
    rodada = $app.findRecordById('pesquisa_rodada', convite.getString('rodada_id'))
  } catch (_) {}
  if (!rodada) return e.json(404, { erro: 'link_invalido' })
  if (rodada.getString('status') === 'encerrada') return e.json(410, { erro: 'rodada_encerrada' })

  const momento = rodada.getString('momento') || 'encerramento'
  const projectKey = rodada.getString('project_key')
  const papel = convite.getString('papel') || 'gestor'

  // 3) respostas ja gravadas (para retomar de onde parou)
  let respostas = []
  try {
    respostas = $app.findRecordsByFilter(
      'pesquisa_resposta',
      'convite_id = {:c}',
      'created',
      300,
      0,
      { c: convite.id },
    )
  } catch (_) {}
  const porCodigo = {}
  for (let i = 0; i < respostas.length; i++) {
    const r = respostas[i]
    porCodigo[r.getString('codigo')] = {
      escala: r.getInt('valor_escala') || null,
      texto: r.getString('valor_texto') || '',
      opcao: r.getString('valor_opcao') || '',
    }
  }

  // 4) itens visiveis: momento + papel + condicional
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

  const visiveis = []
  for (let i = 0; i < itens.length; i++) {
    const it = itens[i]
    const alvo = it.getString('papel_alvo')
    // papel vazio = todos; senao precisa bater. O q01 (papel) nunca aparece: o
    // papel ja vem do convite, perguntar de novo seria dado redundante.
    if (alvo && alvo !== papel) continue
    const cod = it.getString('codigo')
    if (cod === 'q01') continue

    // condicional: hoje so existe "nps<=8" (motivo da nota so para quem deu nota baixa)
    const cond = it.getString('condicional')
    if (cond) {
      const m = /^nps\s*(<=|>=|<|>|=)\s*(\d+)$/.exec(cond.replace(/\s+/g, ''))
      if (m) {
        const nota = porCodigo['q02'] ? porCodigo['q02'].escala : null
        // sem a nota ainda, o item fica escondido — aparece depois que ele responde o NPS
        if (nota === null || nota === undefined) continue
        const op = m[1]
        const val = parseInt(m[2], 10)
        let passa = false
        if (op === '<=') passa = nota <= val
        else if (op === '>=') passa = nota >= val
        else if (op === '<') passa = nota < val
        else if (op === '>') passa = nota > val
        else passa = nota === val
        if (!passa) continue
      }
    }

    visiveis.push({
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
      ordem: it.getInt('ordem'),
    })
  }

  // 5) contexto do projeto (nome que aparece no topo do formulario)
  let projeto = null
  try {
    projeto = $app.findFirstRecordByData('projeto_jornada', 'project_key', projectKey)
  } catch (_) {}

  const obrigatorias = []
  for (let i = 0; i < visiveis.length; i++) {
    if (visiveis[i].obrigatoria) obrigatorias.push(visiveis[i].codigo)
  }

  let faltamObrigatorias = 0
  for (let i = 0; i < obrigatorias.length; i++) {
    const c = obrigatorias[i]
    const r = porCodigo[c]
    const preenchida =
      r && (r.escala !== null || (r.texto || '').length > 0 || (r.opcao || '').length > 0)
    if (!preenchida) faltamObrigatorias++
  }

  return e.json(200, {
    momento: momento,
    rodada_id: rodada.id,
    project_key: projectKey,
    projeto: projeto ? projeto.getString('name') : rodada.getString('project_name'),
    cliente: projeto ? projeto.getString('client_name') : rodada.getString('client_name'),
    respondente: convite.getString('respondente_nome'),
    papel: papel,
    status: convite.getString('status'),
    ja_respondido: convite.getString('status') === 'respondido',
    itens: visiveis,
    respostas: porCodigo,
    total_obrigatorias: obrigatorias.length,
    faltam_obrigatorias: faltamObrigatorias,
    versao: rodada.getInt('instrumento_versao') || 1,
  })
})

routerAdd('POST', '/public/jornada/{token}', (e) => {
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
  if (!rodada) return e.json(404, { erro: 'link_invalido' })
  if (rodada.getString('status') === 'encerrada') return e.json(410, { erro: 'rodada_encerrada' })

  const body = e.requestInfo().body || {}
  const respostas = body.respostas || []
  const finalizar = !!body.finalizar
  const momento = rodada.getString('momento') || 'encerramento'
  const papel = convite.getString('papel') || 'gestor'
  const projectKey = rodada.getString('project_key')

  // itens validos deste convite: mesma regra do GET. Gravar codigo que nao existe
  // no instrumento (ou que nao e deste papel) poluiria a conta.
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
  const permitidos = {}
  const ehNps = {}
  const aceitaNa = {}
  for (let i = 0; i < itens.length; i++) {
    const it = itens[i]
    const alvo = it.getString('papel_alvo')
    if (alvo && alvo !== papel) continue
    const cod = it.getString('codigo')
    permitidos[cod] = true
    if (it.getString('dimensao') === 'nps' && it.getString('tipo') === 'escala10') {
      ehNps[cod] = true
    }
    if (it.getBool('permite_na')) aceitaNa[cod] = true
  }

  let gravadas = 0
  for (let i = 0; i < respostas.length; i++) {
    const r = respostas[i] || {}
    const cod = String(r.codigo || '').trim()
    // comentario_N e a caixa livre do bloco N: nao e item do instrumento, mas tambem
    // nao e resposta solta — guarda no mesmo lugar, com codigo proprio, para o painel
    // conseguir mostrar o comentario junto do bloco que o gerou.
    const ehComentario = cod.indexOf('comentario_') === 0
    // "geral" e a caixa aberta do ultimo bloco: tambem nao e item do instrumento, mas
    // precisa ser gravada para o dono ler depois no painel. Codigo CURTO de proposito:
    // o campo codigo aceita 12 caracteres, e "feedback_geral" estourava em 400 silencioso.
    const ehCaixa = cod === 'geral'
    if (!cod || (!permitidos[cod] && !ehComentario && !ehCaixa)) continue
    // uma resposta por convite+codigo: reenvio atualiza, nao duplica
    let rec = null
    try {
      const achados = $app.findRecordsByFilter(
        'pesquisa_resposta',
        'convite_id = {:c} && codigo = {:k}',
        '',
        1,
        0,
        { c: convite.id, k: cod },
      )
      if (achados.length > 0) rec = achados[0]
    } catch (_) {}
    if (!rec) {
      rec = new Record($app.findCollectionByNameOrId('pesquisa_resposta'))
      rec.set('convite_id', convite.id)
      rec.set('codigo', cod)
      rec.set('project_key', projectKey)
    }

    // ---- "nao sei / nao se aplica" (decisao do dono, 16/12)
    // Grava como OPCAO ('na') e APAGA a escala. Assim a resposta existe (o item conta
    // como respondido, nao trava o avanco) mas nao entra em nenhuma media: o motor de
    // pontuacao le so valor_escala, entao a dimensao fica sem essa resposta, como se
    // nao tivesse sido dada. Zero silencioso faria um projeto sem vivencia parecer
    // pessimo; media inventada faria parecer bom sem dado.
    let escolheuNa = false
    if (String(r.valor_opcao || '') === 'na' && aceitaNa[cod]) {
      rec.set('valor_escala', 0)
      rec.set('valor_opcao', 'na')
      if (r.valor_texto !== undefined) rec.set('valor_texto', String(r.valor_texto).slice(0, 4000))
      escolheuNa = true
    }

    if (
      !escolheuNa &&
      r.valor_escala !== undefined &&
      r.valor_escala !== null &&
      r.valor_escala !== ''
    ) {
      const v = Math.floor(Number(r.valor_escala))
      // NPS e 0..10; as demais escalas sao 1..5. Cortar fora disso e dado invalido.
      if (ehNps[cod]) {
        if (v >= 0 && v <= 10) rec.set('valor_escala', v)
      } else if (v >= 1 && v <= 5) rec.set('valor_escala', v)
      // numero escolhido apaga o "na" anterior
      if (rec.getString('valor_opcao') === 'na') rec.set('valor_opcao', '')
    }
    if (r.valor_texto !== undefined && !escolheuNa) {
      rec.set('valor_texto', String(r.valor_texto).slice(0, 4000))
    }
    if (r.valor_opcao !== undefined && !escolheuNa) {
      rec.set('valor_opcao', String(r.valor_opcao).slice(0, 300))
    }
    rec.set('salvo_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
    $app.save(rec)
    gravadas++
  }

  // ---- estado do convite
  let todas = []
  try {
    todas = $app.findRecordsByFilter('pesquisa_resposta', 'convite_id = {:c}', 'created', 300, 0, {
      c: convite.id,
    })
  } catch (_) {}
  const respondidos = {}
  for (let i = 0; i < todas.length; i++) {
    const r = todas[i]
    const t = r.getString('valor_texto')
    const o = r.getString('valor_opcao')
    const esc = r.getInt('valor_escala')
    respondidos[r.getString('codigo')] = esc > 0 || (t && t.length > 0) || (o && o.length > 0)
  }

  // faltantes: so os obrigatorios e visiveis (respeita papel e condicional)
  const faltando = []
  let notaNps = null
  for (let i = 0; i < itens.length; i++) {
    const it = itens[i]
    const cod = it.getString('codigo')
    if (cod === 'q01') continue
    if (!permitidos[cod]) continue
    if (ehNps[cod]) {
      // recalcula a nota depois de gravar (o motivo depende dela)
      try {
        const rr = $app.findRecordsByFilter(
          'pesquisa_resposta',
          'convite_id = {:c} && codigo = {:k}',
          '',
          1,
          0,
          { c: convite.id, k: cod },
        )
        if (rr.length > 0) notaNps = rr[0].getInt('valor_escala')
      } catch (_) {}
    }
    const cond = it.getString('condicional')
    if (cond) {
      const m = /^nps\s*(<=|>=|<|>|=)\s*(\d+)$/.exec(cond.replace(/\s+/g, ''))
      if (m) {
        if (notaNps === null) continue
        const op = m[1]
        const val = parseInt(m[2], 10)
        let passa = false
        if (op === '<=') passa = notaNps <= val
        else if (op === '>=') passa = notaNps >= val
        else if (op === '<') passa = notaNps < val
        else if (op === '>') passa = notaNps > val
        else passa = notaNps === val
        if (!passa) continue
      }
    }
    if (it.getBool('obrigatoria') && !respondidos[cod]) faltando.push(cod)
  }

  if (finalizar && faltando.length === 0) {
    convite.set('status', 'respondido')
    convite.set('respondido_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
  } else if (gravadas > 0) {
    convite.set('status', 'parcial')
  }
  convite.set('ultima_atividade', Math.floor(Date.now() / 1000))
  $app.save(convite)

  // fecha a rodada sozinha quando todo mundo respondeu — o dono nao precisa clicar
  let pendentes = 0
  try {
    const convs = $app.findRecordsByFilter('pesquisa_convite', 'rodada_id = {:r}', '', 300, 0, {
      r: rodada.id,
    })
    for (let i = 0; i < convs.length; i++) {
      if (convs[i].getString('status') !== 'respondido') pendentes++
    }
    if (pendentes === 0 && convs.length > 0 && rodada.getString('status') === 'aberta') {
      rodada.set('status', 'encerrada')
      rodada.set('encerrada_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
      $app.save(rodada)
    }
  } catch (_) {}

  return e.json(200, {
    gravadas: gravadas,
    finalizado: finalizar && faltando.length === 0,
    faltando: faltando,
  })
})
