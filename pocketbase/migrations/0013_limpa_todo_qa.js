// 0013 — Fecha a limpeza: apaga TODO projeto de teste QA-* e o que pende dele.
//
// A 0012 rodou antes de eu criar o ultimo projeto de captura (QA-P5), e migration nao
// roda duas vezes neste tipo de caso. Esta varre por prefixo em vez de lista fixa, entao
// pega qualquer QA-* que eu tenha deixado para tras — e roda inofensiva se nao houver.
//
// NUNCA toca em projeto real: o filtro e o prefixo QA-, que so os meus testes usam.
migrate(
  (app) => {
    try {
      let projetos = []
      try {
        projetos = app.findRecordsByFilter('projeto_jornada', 'project_key ~ "QA-"', '', 200, 0)
      } catch (_) {}
      const chaves = {}
      for (let i = 0; i < projetos.length; i++) chaves[projetos[i].getString('project_key')] = true

      // rodadas desses projetos
      const rodadas = []
      for (const k in chaves) {
        try {
          const r = app.findRecordsByFilter('pesquisa_rodada', 'project_key = {:k}', '', 50, 0, {
            k: k,
          })
          for (let i = 0; i < r.length; i++) rodadas.push(r[i])
        } catch (_) {}
      }

      // convites (e respostas) de qualquer rodada de teste, mais os @qa.invalid soltos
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
      for (const k in chaves) {
        try {
          const mais = app.findRecordsByFilter(
            'jornada_interlocutor',
            'project_key = {:k}',
            '',
            100,
            0,
            { k: k },
          )
          for (let i = 0; i < mais.length; i++) {
            try {
              app.delete(mais[i])
            } catch (_) {}
          }
        } catch (_) {}
      }

      for (let i = 0; i < projetos.length; i++) {
        try {
          app.delete(projetos[i])
        } catch (_) {}
      }

      // tratativas de teste, se alguma ficou
      try {
        const trats = app.findRecordsByFilter('pesquisa_tratativa', 'id != ""', '', 300, 0)
        for (let i = 0; i < trats.length; i++) {
          if (chaves[trats[i].getString('project_key')]) {
            try {
              app.delete(trats[i])
            } catch (_) {}
          }
        }
      } catch (_) {}
    } catch (_) {}
  },
  () => {},
)
