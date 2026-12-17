// 0017 — convite com celular e token de leitura do painel.
//
// POR QUE O CELULAR MORA NO CONVITE, E NAO SO NO INTERLOCUTOR: o telefone e do
// respondente, mas quem responde pode mudar entre rodadas; o convite e o registro de
// "esta pessoa, nesta rodada". Tambem e o que permite mandar o link por WhatsApp sem
// depender de o integrante ter celular cadastrado no projeto.
//
// O INTERLOCUTOR TAMBEM GANHA CELULAR (31/12): e la que ele digita, uma vez, e o convite
// herda. Sem isso ele digitaria o telefone em cada envio.
//
// `resp_painel` e `resp_senha`: o painel de resposta do PROPRIO cliente. Separa do token
// do admin — quem tem o link do painel ve o projeto dele, nunca a base toda.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_convite')
    const tem = function (nome) {
      try {
        return !!col.fields.getByName(nome)
      } catch (_) {
        return false
      }
    }
    if (!tem('celular')) col.fields.add(new TextField({ name: 'celular', max: 30 }))
    if (!tem('envio_whats')) col.fields.add(new BoolField({ name: 'envio_whats' }))
    if (!tem('envio_email')) col.fields.add(new BoolField({ name: 'envio_email' }))
    app.save(col)

    const inter = app.findCollectionByNameOrId('jornada_interlocutor')
    const temI = function (nome) {
      try {
        return !!inter.fields.getByName(nome)
      } catch (_) {
        return false
      }
    }
    if (!temI('celular')) inter.fields.add(new TextField({ name: 'celular', max: 30 }))
    app.save(inter)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_convite')
    for (const n of ['celular', 'envio_whats', 'envio_email']) {
      try {
        col.fields.removeByName(n)
      } catch (_) {}
    }
    app.save(col)
    const inter = app.findCollectionByNameOrId('jornada_interlocutor')
    try {
      inter.fields.removeByName('celular')
    } catch (_) {}
    app.save(inter)
  },
)
