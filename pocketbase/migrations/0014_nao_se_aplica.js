// 0014 — "Nao sei / nao se aplica" na escala (decisao do dono, 16/12).
//
// MOTIVO: o respondente e C-level de cliente e nem sempre tem vivencia de um ponto
// especifico. Sem essa opcao ele chuta um numero para conseguir avancar — e chute vira
// nota, e nota vira decisao.
//
// REGRA QUE PROTEGE A CONTA: "nao se aplica" NAO E ZERO E NAO E MEDIA. A resposta e
// gravada com valor_opcao = 'na' e valor_escala vazio, e o motor de pontuacao ignora —
// a dimensao daquele item fica sem aquela resposta, como se a pessoa nao tivesse
// respondido. Zero silencioso faria um projeto sem vivencia parecer pessimo; media
// inventada faria parecer bom sem dado.
//
// O item continua OBRIGATORIO: marcar "nao se aplica" e uma resposta valida (conta como
// respondido), so nao entra na media.
//
// `permite_na` liga por item. O NPS fica de fora: quem nao tem opiniao nao e promotor
// nem detrator, e uma saida "nao sei" no NPS distorceria o indice.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_item')

    const tem = function (nome) {
      try {
        return !!col.fields.getByName(nome)
      } catch (_) {
        return false
      }
    }

    if (!tem('permite_na')) {
      col.fields.add(new BoolField({ name: 'permite_na' }))
    }
    if (!tem('rotulo_na')) {
      col.fields.add(new TextField({ name: 'rotulo_na', max: 60 }))
    }
    app.save(col)

    let itens = []
    try {
      itens = app.findRecordsByFilter('pesquisa_item', 'id != ""', '', 400, 0)
    } catch (_) {}
    for (let i = 0; i < itens.length; i++) {
      const it = itens[i]
      const tipo = it.getString('tipo')
      const invertida = it.getBool('invertida')
      const deveTer = tipo === 'escala5' && !invertida
      if (it.getBool('permite_na') !== deveTer) {
        it.set('permite_na', deveTer)
        if (!it.getString('rotulo_na')) {
          it.set('rotulo_na', 'Não sei / não se aplica')
        }
        app.save(it)
      }
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_item')
    try {
      col.fields.removeByName('permite_na')
    } catch (_) {}
    try {
      col.fields.removeByName('rotulo_na')
    } catch (_) {}
    app.save(col)
  },
)
