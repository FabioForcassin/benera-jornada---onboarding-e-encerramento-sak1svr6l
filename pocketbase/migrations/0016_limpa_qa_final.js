// 0016 — Limpa os projetos de teste QA-* desta sessao.
// Varre por prefixo, entao pega qualquer QA-* que tenha sobrado. Roda inofensiva se nao
// houver nada. Nunca toca em projeto real: o filtro e o prefixo QA-.
migrate(
  (app) => {
    try {
      let projetos = []
      try {
        projetos = app.findRecordsByFilter('projeto_jornada', 'project_key ~ "QA-"', '', 200, 0)
      } catch (_) {}
      const chaves = {}
      for (let i = 0; i < projetos.length; i++) chaves[projetos[i].getString('project_key')] = true

      const rodadas = []
      for (const k in chaves) {
        try {
          const r = app.findRecordsByFilter('pesquisa_rodada', 'project_key = {:k}', '', 50, 0, {
            k: k,
          })
          for (let i = 0; i < r.length; i++) rodadas.push(r[i])
        } catch (_) {}
      }
      const rodadaIds = {}
      for (let i = 0; i < rodadas.length; i++) rodadaIds[rodadas[i].id] = true

      let convites = []
      try {
        convites = app.findRecordsByFilter('pesquisa_convite', 'id != ""', '', 500, 0)
      } catch (_) {}
      for (let i = 0; i < convites.length; i++) {
        const c = convites[i]
        const doTeste =
          rodadaIds[c.getString('rodada_id')] ||
          c.getString('respondente_email').indexOf('qa.invalid') >= 0
        if (!doTeste) continue
        try {
          const resp = app.findRecordsByFilter(
            'pesquisa_resposta',
            'convite_id = {:c}',
            '',
            500,
            0,
            { c: c.id },
          )
          for (let j = 0; j < resp.length; j++) app.delete(resp[j])
        } catch (_) {}
        try {
          app.delete(c)
        } catch (_) {}
      }

      for (let i = 0; i < rodadas.length; i++) {
        try {
          app.delete(rodadas[i])
        } catch (_) {}
      }

      let inter = []
      try {
        inter = app.findRecordsByFilter('jornada_interlocutor', 'email ~ "qa.invalid"', '', 200, 0)
      } catch (_) {}
      for (let i = 0; i < inter.length; i++) {
        try {
          app.delete(inter[i])
        } catch (_) {}
      }

      for (let i = 0; i < projetos.length; i++) {
        try {
          app.delete(projetos[i])
        } catch (_) {}
      }
    } catch (_) {}
  },
  () => {},
)
