// 0018 — limpa o projeto de teste QA-ENVIO e o convite que ele gerou.
migrate(
  (app) => {
    let projetos = []
    try {
      projetos = app.findRecordsByFilter('projeto_jornada', 'project_key ~ "QA-"', '', 200, 0)
    } catch (_) {}
    for (let i = 0; i < projetos.length; i++) {
      const p = projetos[i]
      const key = p.getString('project_key')
      let rodadas = []
      try {
        rodadas = app.findRecordsByFilter('pesquisa_rodada', 'project_key = {:k}', '', 50, 0, {
          k: key,
        })
      } catch (_) {}
      for (let j = 0; j < rodadas.length; j++) {
        let convs = []
        try {
          convs = app.findRecordsByFilter('pesquisa_convite', 'rodada_id = {:r}', '', 300, 0, {
            r: rodadas[j].id,
          })
        } catch (_) {}
        for (let k = 0; k < convs.length; k++) {
          try {
            const resp = app.findRecordsByFilter(
              'pesquisa_resposta',
              'convite_id = {:c}',
              '',
              400,
              0,
              { c: convs[k].id },
            )
            for (let m = 0; m < resp.length; m++) app.delete(resp[m])
          } catch (_) {}
          try {
            app.delete(convs[k])
          } catch (_) {}
        }
        try {
          app.delete(rodadas[j])
        } catch (_) {}
      }
      let inter = []
      try {
        inter = app.findRecordsByFilter('jornada_interlocutor', 'project_key = {:k}', '', 200, 0, {
          k: key,
        })
      } catch (_) {}
      for (let j = 0; j < inter.length; j++) {
        try {
          app.delete(inter[j])
        } catch (_) {}
      }
      try {
        app.delete(p)
      } catch (_) {}
    }
    // restos por prefixo de e-mail de teste
    let inter2 = []
    try {
      inter2 = app.findRecordsByFilter('jornada_interlocutor', 'email ~ "qa.invalid"', '', 200, 0)
    } catch (_) {}
    for (let i = 0; i < inter2.length; i++) {
      try {
        app.delete(inter2[i])
      } catch (_) {}
    }
  },
  () => {},
)
