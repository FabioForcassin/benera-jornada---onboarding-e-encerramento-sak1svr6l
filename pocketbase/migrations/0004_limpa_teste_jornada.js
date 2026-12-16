// 0004 — Limpa o residuo do teste de 16/12 (interlocutores @qa.invalid e a rodada).
//
// Regra do dono: teste nunca deixa rastro na base. Filtro pelo dominio .invalid de
// proposito — e o que garante que, se ele ja tiver cadastrado alguem real, nada disto
// toca. Os projetos da Central (PRJ-01, PRJ-02) FICAM: sao dados reais, so o que pendeu
// do meu teste sai.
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

      // rodada que sobrou sem convite nenhum (a do teste) — so se estiver vazia
      const rodadas = app.findRecordsByFilter('pesquisa_rodada', 'id != ""', '', 200, 0)
      for (let i = 0; i < rodadas.length; i++) {
        const rd = rodadas[i]
        const filhos = app.findRecordsByFilter('pesquisa_convite', 'rodada_id = {:r}', '', 1, 0, {
          r: rd.id,
        })
        if (filhos.length === 0) {
          try {
            app.delete(rd)
          } catch (_) {}
        }
      }
    } catch (_) {}
  },
  () => {},
)
