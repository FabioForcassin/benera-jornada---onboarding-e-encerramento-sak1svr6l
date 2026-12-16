// 0001 — Benera Jornada: onboarding e encerramento de projeto.
//
// ARQUITETURA (decisao do dono, 16/12): este e um sistema APARTADO da Benera Central.
// A Central e a fonte (empresa, contato, projeto) e continua sendo o back-end de gestao
// do dia a dia. Aqui so entra o que a Central nao faz: o instrumento de abertura
// (onboarding) e o de encerramento, com convite por token, resposta publica e painel.
//
// Direcao do dado: Central -> Jornada. Somente leitura. Este sistema NUNCA escreve na
// Central. Para isso ele guarda um ESPELHO do projeto (projeto_jornada) em vez de
// consultar a Central a cada tela: se a Central cair, o painel continua abrindo.
//
// UM MOTOR, DOIS MOMENTOS. Abertura e encerramento usam as mesmas colecoes porque o
// mecanismo e identico: item versionado -> rodada -> convite com token -> resposta.
// O que muda e o `momento` e a regua de pontuacao.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    let colProj = null
    try {
      colProj = app.findCollectionByNameOrId('projeto_jornada')
    } catch (_) {
      colProj = new Collection({
        name: 'projeto_jornada',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colProj.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colProj.fields.add(new TextField({ name: 'name', required: true, max: 200 }))
      colProj.fields.add(new TextField({ name: 'client_name', max: 200 }))
      colProj.fields.add(new TextField({ name: 'client_id', max: 100 }))
      colProj.fields.add(new TextField({ name: 'service_type', max: 120 }))
      colProj.fields.add(new TextField({ name: 'stage', max: 120 }))
      colProj.fields.add(new TextField({ name: 'owner_name', max: 200 }))
      colProj.fields.add(new TextField({ name: 'owner_email', max: 200 }))
      colProj.fields.add(new DateField({ name: 'inicio' }))
      colProj.fields.add(new DateField({ name: 'fim' }))
      colProj.fields.add(
        new SelectField({ name: 'origem', maxSelect: 1, values: ['central', 'manual'] }),
      )
      colProj.fields.add(new BoolField({ name: 'ativo' }))
      colProj.fields.add(new TextField({ name: 'observacao', max: 1000 }))
      colProj.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colProj.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colProj)
    }

    let colInter = null
    try {
      colInter = app.findCollectionByNameOrId('jornada_interlocutor')
    } catch (_) {
      colInter = new Collection({
        name: 'jornada_interlocutor',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colInter.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colInter.fields.add(new TextField({ name: 'nome', required: true, max: 200 }))
      colInter.fields.add(new TextField({ name: 'email', required: true, max: 200 }))
      colInter.fields.add(new TextField({ name: 'cargo', max: 150 }))
      colInter.fields.add(
        new SelectField({ name: 'papel', maxSelect: 1, values: ['sponsor', 'gestor', 'usuario'] }),
      )
      colInter.fields.add(new BoolField({ name: 'ativo' }))
      colInter.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colInter.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colInter)
    }

    let colItem = null
    try {
      colItem = app.findCollectionByNameOrId('pesquisa_item')
    } catch (_) {
      colItem = new Collection({
        name: 'pesquisa_item',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colItem.fields.add(new TextField({ name: 'codigo', required: true, max: 12 }))
      colItem.fields.add(
        new SelectField({
          name: 'momento',
          maxSelect: 1,
          values: ['abertura', 'encerramento'],
        }),
      )
      colItem.fields.add(new TextField({ name: 'pergunta', required: true, max: 400 }))
      colItem.fields.add(new TextField({ name: 'ajuda', max: 400 }))
      colItem.fields.add(
        new SelectField({
          name: 'dimensao',
          maxSelect: 1,
          values: ['contexto', 'valor', 'tecnica', 'prazo', 'conducao', 'nps', 'aberto'],
        }),
      )
      colItem.fields.add(
        new SelectField({
          name: 'tipo',
          maxSelect: 1,
          values: ['escala5', 'escala10', 'texto', 'opcao', 'sim_nao'],
        }),
      )
      colItem.fields.add(new TextField({ name: 'opcoes', max: 500 }))
      colItem.fields.add(new TextField({ name: 'rotulo_1', max: 80 }))
      colItem.fields.add(new TextField({ name: 'rotulo_5', max: 80 }))
      colItem.fields.add(new TextField({ name: 'papel_alvo', max: 60 }))
      colItem.fields.add(new TextField({ name: 'condicional', max: 80 }))
      colItem.fields.add(new NumberField({ name: 'ordem' }))
      colItem.fields.add(new BoolField({ name: 'obrigatoria' }))
      colItem.fields.add(new BoolField({ name: 'invertida' }))
      colItem.fields.add(new BoolField({ name: 'ativa' }))
      colItem.fields.add(new NumberField({ name: 'versao' }))
      colItem.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colItem.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colItem)
    }

    let colRodada = null
    try {
      colRodada = app.findCollectionByNameOrId('pesquisa_rodada')
    } catch (_) {
      colRodada = new Collection({
        name: 'pesquisa_rodada',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colRodada.fields.add(new TextField({ name: 'project_key', required: true, max: 100 }))
      colRodada.fields.add(new TextField({ name: 'project_name', max: 200 }))
      colRodada.fields.add(new TextField({ name: 'client_name', max: 200 }))
      colRodada.fields.add(
        new SelectField({
          name: 'momento',
          maxSelect: 1,
          values: ['abertura', 'encerramento'],
        }),
      )
      colRodada.fields.add(new NumberField({ name: 'instrumento_versao' }))
      colRodada.fields.add(
        new SelectField({
          name: 'status',
          maxSelect: 1,
          values: ['rascunho', 'aberta', 'encerrada'],
        }),
      )
      colRodada.fields.add(new DateField({ name: 'aberta_em' }))
      colRodada.fields.add(new DateField({ name: 'fecha_em' }))
      colRodada.fields.add(new DateField({ name: 'encerrada_em' }))
      colRodada.fields.add(new TextField({ name: 'criada_por', max: 200 }))
      colRodada.fields.add(new TextField({ name: 'observacao', max: 1000 }))
      colRodada.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colRodada.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colRodada)
    }

    let colConvite = null
    try {
      colConvite = app.findCollectionByNameOrId('pesquisa_convite')
    } catch (_) {
      colConvite = new Collection({
        name: 'pesquisa_convite',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colConvite.fields.add(
        new RelationField({
          name: 'rodada_id',
          maxSelect: 1,
          required: true,
          collectionId: colRodada.id,
          cascadeDelete: true,
        }),
      )
      colConvite.fields.add(new TextField({ name: 'codigo_convite', required: true, max: 80 }))
      colConvite.fields.add(new TextField({ name: 'respondente_nome', max: 200 }))
      colConvite.fields.add(new TextField({ name: 'respondente_email', max: 200 }))
      colConvite.fields.add(
        new SelectField({ name: 'papel', maxSelect: 1, values: ['sponsor', 'gestor', 'usuario'] }),
      )
      colConvite.fields.add(
        new SelectField({
          name: 'status',
          maxSelect: 1,
          values: ['pendente', 'parcial', 'respondido'],
        }),
      )
      colConvite.fields.add(new DateField({ name: 'enviado_em' }))
      colConvite.fields.add(new DateField({ name: 'respondido_em' }))
      colConvite.fields.add(new NumberField({ name: 'lembretes' }))
      colConvite.fields.add(new NumberField({ name: 'ultima_atividade' }))
      colConvite.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colConvite.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colConvite)
    }

    let colResp = null
    try {
      colResp = app.findCollectionByNameOrId('pesquisa_resposta')
    } catch (_) {
      colResp = new Collection({
        name: 'pesquisa_resposta',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colResp.fields.add(
        new RelationField({
          name: 'convite_id',
          maxSelect: 1,
          required: true,
          collectionId: colConvite.id,
          cascadeDelete: true,
        }),
      )
      colResp.fields.add(new TextField({ name: 'project_key', max: 100 }))
      colResp.fields.add(new TextField({ name: 'codigo', required: true, max: 12 }))
      colResp.fields.add(new NumberField({ name: 'valor_escala' }))
      colResp.fields.add(new TextField({ name: 'valor_texto', max: 4000 }))
      colResp.fields.add(new TextField({ name: 'valor_opcao', max: 300 }))
      colResp.fields.add(new DateField({ name: 'salvo_em' }))
      colResp.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colResp.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colResp)
    }

    let colTrat = null
    try {
      colTrat = app.findCollectionByNameOrId('pesquisa_tratativa')
    } catch (_) {
      colTrat = new Collection({
        name: 'pesquisa_tratativa',
        type: 'base',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
      })
      colTrat.fields.add(new TextField({ name: 'project_key', max: 100 }))
      colTrat.fields.add(new TextField({ name: 'rodada_id', max: 60 }))
      colTrat.fields.add(new TextField({ name: 'codigo', max: 12 }))
      colTrat.fields.add(
        new SelectField({
          name: 'tipo',
          maxSelect: 1,
          values: ['contato', 'correcao', 'processo', 'comercial'],
        }),
      )
      colTrat.fields.add(new TextField({ name: 'descricao', required: true, max: 2000 }))
      colTrat.fields.add(new TextField({ name: 'responsavel', max: 200 }))
      colTrat.fields.add(new DateField({ name: 'prazo' }))
      colTrat.fields.add(
        new SelectField({
          name: 'status',
          maxSelect: 1,
          values: ['aberta', 'em_andamento', 'concluida'],
        }),
      )
      colTrat.fields.add(new TextField({ name: 'resultado', max: 2000 }))
      colTrat.fields.add(new AutodateField({ name: 'created', onCreate: true }))
      colTrat.fields.add(new AutodateField({ name: 'updated', onCreate: true, onUpdate: true }))
      app.save(colTrat)
    }

    try {
      app.findAuthRecordByEmail('_pb_users_auth_', 'fabio.forcassin@benera.com.br')
    } catch (_) {
      const u = new Record(users)
      u.setEmail('fabio.forcassin@benera.com.br')
      u.setPassword('Skip@Pass')
      u.setVerified(true)
      u.set('name', 'Fábio Forcassin')
      app.save(u)
    }
  },
  (app) => {
    for (const n of [
      'pesquisa_tratativa',
      'pesquisa_resposta',
      'pesquisa_convite',
      'pesquisa_rodada',
      'pesquisa_item',
      'jornada_interlocutor',
      'projeto_jornada',
    ]) {
      try {
        app.delete(app.findCollectionByNameOrId(n))
      } catch (_) {}
    }
  },
)
