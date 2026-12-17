// 0014 — Remove o item q16 (opt-in de depoimento) do instrumento.
//
// POR QUE E MIGRACAO E NAO DELETE NA MAO: a previa em /paginas e o formulario publico
// leem o item direto da colecao `pesquisa_item` (`momento = {:m} && ativa = true`).
// Esconder so na tela deixaria o item no banco e ele voltaria a aparecer na proxima
// copia do projeto. A remocao e seletiva (codigo = 'q16'): nada mais do instrumento e
// tocado, e rodar de novo nao recria nem apaga nada a mais.
//
// O consentimento de depoimento da ABERTURA (checkbox 'Toparia fazer um depoimento
// formal', campo `consent_depoimento` do convite) continua existindo: e outro mecanismo,
// sem relacao com este item.
migrate(
  (app) => {
    // apaga so o q16; se ja tiver sido removido, nao faz nada
    let alvo = null
    try {
      alvo = app.findFirstRecordByData('pesquisa_item', 'codigo', 'q16')
    } catch (_) {}
    if (alvo) app.delete(alvo)
  },
  (app) => {
    // revert: recria o q16 exatamente como estava (versao 2, ordem 18)
    const col = app.findCollectionByNameOrId('pesquisa_item')
    const jaTem = app.findRecordsByFilter('pesquisa_item', "codigo = 'q16'", 'ordem', 1, 0)
    if (jaTem.length > 0) return
    const rec = new Record(col)
    rec.set('codigo', 'q16')
    rec.set('momento', 'encerramento')
    rec.set('pergunta', 'Autorizo o uso desta declaração como depoimento, com meu nome e empresa.')
    rec.set(
      'ajuda',
      'Opcional e independente das suas respostas. Sem esta autorização nada do que você escreveu é publicado.',
    )
    rec.set('dimensao', 'contexto')
    rec.set('tipo', 'opcao')
    rec.set('opcoes', 'Autorizo|Não autorizo')
    rec.set('rotulo_1', '')
    rec.set('rotulo_5', '')
    rec.set('papel_alvo', '')
    rec.set('condicional', '')
    rec.set('ordem', 18)
    rec.set('obrigatoria', false)
    rec.set('invertida', false)
    rec.set('ativa', true)
    rec.set('versao', 2)
    app.save(rec)
  },
)
