// 0011 — Limpa o teste QA-PUB usado para conferir a producao em 16/12.
// Mesmo criterio de sempre: .invalid + chave de teste. O que e do dono fica.
migrate(
  (app) => {
    try {
      const convs = app.findRecordsByFilter(
        'pesquisa_convite',
        'respondente_email ~ "qa.invalid"',
        '',
        50,
        0,
      )
      for (let i = 0; i < convs.length; i++) {
        try {
          const resp = app.findRecordsByFilter(
            'pesquisa_resposta',
            'convite_id = {:c}',
            '',
            300,
            0,
            { c: convs[i].id },
          )
          for (let j = 0; j < resp.length; j++) app.delete(resp[j])
        } catch (_) {}
        try {
          app.delete(convs[i])
        } catch (_) {}
      }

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

      const rodadas = app.findRecordsByFilter(
        'pesquisa_rodada',
        'project_key = "QA-PUB"',
        '',
        20,
        0,
      )
      for (let i = 0; i < rodadas.length; i++) {
        try {
          app.delete(rodadas[i])
        } catch (_) {}
      }

      try {
        const p = app.findFirstRecordByData('projeto_jornada', 'project_key', 'QA-PUB')
        app.delete(p)
      } catch (_) {}
    } catch (_) {}
  },
  () => {},
)
