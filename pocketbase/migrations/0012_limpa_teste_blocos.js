// 0012 — Limpa os testes QA-B2 (fluxo dos 5 blocos) de 16/12.
// Criterio de sempre: .invalid + chave de teste. O que e do dono fica.
migrate(
  (app) => {
    try {
      const convs = app.findRecordsByFilter(
        'pesquisa_convite',
        'respondente_email ~ "qa.invalid"',
        '',
        100,
        0,
      )
      for (let i = 0; i < convs.length; i++) {
        try {
          const resp = app.findRecordsByFilter(
            'pesquisa_resposta',
            'convite_id = {:c}',
            '',
            400,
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
        100,
        0,
      )
      for (let i = 0; i < inter.length; i++) {
        try {
          app.delete(inter[i])
        } catch (_) {}
      }

      const chaves = ['QA-P5', 'QA-B2', 'QA-PUB', 'QA-ONB', 'QA-MIN', 'QA-CTX', 'QA-SHOT', 'QA-EXC']
      for (let k = 0; k < chaves.length; k++) {
        const chave = chaves[k]
        try {
          const rodadas = app.findRecordsByFilter(
            'pesquisa_rodada',
            'project_key = {:k}',
            '',
            20,
            0,
            { k: chave },
          )
          for (let i = 0; i < rodadas.length; i++) {
            try {
              app.delete(rodadas[i])
            } catch (_) {}
          }
        } catch (_) {}
        try {
          const p = app.findFirstRecordByData('projeto_jornada', 'project_key', chave)
          app.delete(p)
        } catch (_) {}
      }
    } catch (_) {}
  },
  () => {},
)
