// 0006 — Consentimentos e papel declarado na abertura (decisao do dono, 16/12).
//
// O dono quer que os tres consentimentos e o papel no projeto sejam marcados NA TELA DE
// ABERTURA, antes da primeira pergunta — e que ao clicar "Comecar" isso ja esteja gravado.
// Sao dados do CONVITE, nao respostas do instrumento: consentimento tem que sobreviver a
// mudanca de instrumento, e o papel declarado e uma informacao sobre a pessoa, nao uma
// pergunta da pesquisa (por isso o q01 nunca era perguntado).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_convite')

    const tem = (nome) => {
      try {
        return !!col.fields.getByName(nome)
      } catch (_) {
        return false
      }
    }

    // nada publico sem autorizacao: cada consentimento e um booleano proprio
    if (!tem('consent_contato')) {
      col.fields.add(new BoolField({ name: 'consent_contato' }))
    }
    if (!tem('consent_depoimento')) {
      col.fields.add(new BoolField({ name: 'consent_depoimento' }))
    }
    if (!tem('consent_publicacao')) {
      col.fields.add(new BoolField({ name: 'consent_publicacao' }))
    }
    // papel que a propria pessoa declara (o `papel` do convite e o que o Fabio definiu
    // e continua mandando em quais itens aparecem — os dois podem divergir, e divergir
    // e um sinal, nao um erro)
    if (!tem('papel_declarado')) {
      col.fields.add(
        new SelectField({
          name: 'papel_declarado',
          maxSelect: 1,
          values: ['sponsor', 'gestor', 'usuario'],
        }),
      )
    }
    if (!tem('contexto_em')) {
      col.fields.add(new DateField({ name: 'contexto_em' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('pesquisa_convite')
    for (const n of [
      'consent_contato',
      'consent_depoimento',
      'consent_publicacao',
      'papel_declarado',
      'contexto_em',
    ]) {
      try {
        col.fields.removeByName(n)
      } catch (_) {}
    }
    app.save(col)
  },
)
