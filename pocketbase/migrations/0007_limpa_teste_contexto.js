// 0007 — Limpa o teste QA-CTX de 16/12 (consentimentos, comentarios, senioridade).
//
// Mesmo criterio das limpezas anteriores: filtra por dominio .invalid e pela chave
// QA-CTX. O que o dono cadastrou de verdade (PRJ-01, PRJ-02) fica. Roda de novo sem
// efeito.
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
        'project_key = "QA-CTX"',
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
        const p = app.findFirstRecordByData('projeto_jornada', 'project_key', 'QA-CTX')
        app.delete(p)
      } catch (_) {}
    } catch (_) {}
  },
  () => {},
)
