// 0003 — Limpa o residuo do teste de hoje (QA-J1 e tudo que pendeu dele).
//
// Regra do dono: teste nunca deixa rastro na base. Este projeto nasceu hoje e o unico
// dado dentro dele e o meu teste: um projeto QA, dois interlocutores @qa.invalid, uma
// rodada, dois convites e uma resposta. Filtro pelo dominio .invalid de proposito —
// e o que garante que, se o dono ja tiver cadastrado algo real, isto nao toca.
migrate(
  (app) => {
    try {
      // respostas dos convites de teste
      const convs = app.findRecordsByFilter(
        'pesquisa_convite',
        'respondente_email ~ "qa.invalid"',
        '',
        50,
        0,
      )
      for (let i = 0; i < convs.length; i++) {
        const c = convs[i]
        try {
          const resp = app.findRecordsByFilter(
            'pesquisa_resposta',
            'convite_id = {:c}',
            '',
            200,
            0,
            { c: c.id },
          )
          for (let j = 0; j < resp.length; j++) app.delete(resp[j])
        } catch (_) {}
        try {
          app.delete(c)
        } catch (_) {}
      }

      // rodadas do projeto de teste
      const rodadas = app.findRecordsByFilter('pesquisa_rodada', 'project_key = "QA-J1"', '', 20, 0)
      for (let i = 0; i < rodadas.length; i++) {
        try {
          app.delete(rodadas[i])
        } catch (_) {}
      }

      // interlocutores de teste
      const inter = app.findRecordsByFilter(
        'jornada_interlocutor',
        'email ~ "qa.invalid"',
        '',
        50,
        0,
      )
      for (let i = 0; i < inter.length; i++) {
        try {
          app.delete(inter[i])
        } catch (_) {}
      }

      // o projeto espelho
      try {
        const p = app.findFirstRecordByData('projeto_jornada', 'project_key', 'QA-J1')
        app.delete(p)
      } catch (_) {}

      // tratativas de teste, se alguma tiver sobrado
      const trats = app.findRecordsByFilter(
        'pesquisa_tratativa',
        'project_key = "QA-J1"',
        '',
        50,
        0,
      )
      for (let i = 0; i < trats.length; i++) {
        try {
          app.delete(trats[i])
        } catch (_) {}
      }
    } catch (_) {}
  },
  () => {},
)
