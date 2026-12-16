// 0005 — Limpa o residuo do teste de incluir/excluir de 16/12.
//
// Filtro pelo dominio .invalid e pela chave QA-EXC: o que o dono ja cadastrou de verdade
// (PRJ-01, PRJ-02) fica. Roda de novo sem efeito: se nao houver nada, nao faz nada.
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

      const rodadas = app.findRecordsByFilter(
        'pesquisa_rodada',
        'project_key = "QA-EXC"',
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
        const p = app.findFirstRecordByData('projeto_jornada', 'project_key', 'QA-EXC')
        app.delete(p)
      } catch (_) {}

      // ordem do q02/q03 foi mexida no teste de mover: reassenta a sequencia original
      // para o dono nao abrir a tela com a lista trocada.
      const ordemOriginal = {
        q01: 1,
        q02: 2,
        q02b: 3,
        q03: 4,
        q04: 5,
        q05: 6,
        q06: 7,
        q07: 8,
        q08: 9,
        q09: 10,
        q10: 11,
        q11: 12,
        q12: 13,
        q12b: 14,
        q13: 15,
        q14: 16,
        q15: 17,
        q16: 18,
      }
      for (const cod of Object.keys(ordemOriginal)) {
        try {
          const it = app.findFirstRecordByData('pesquisa_item', 'codigo', cod)
          if (it.getInt('ordem') !== ordemOriginal[cod]) {
            it.set('ordem', ordemOriginal[cod])
            app.save(it)
          }
        } catch (_) {}
      }
    } catch (_) {}
  },
  () => {},
)
