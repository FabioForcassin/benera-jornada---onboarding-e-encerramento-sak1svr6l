// Envio dos links da pesquisa — e-mail com cara de Benera, e WhatsApp como caminho.
//
// TRES PROBLEMAS QUE ESTE ARQUIVO RESOLVE (dono, 16/12, depois do teste dele):
//
// 1. O E-MAIL ERA FEIO. Antes era um `html` de tres paragrafos com um <a> cru, saindo
//    como "Olá, FULANO." — sem marca, sem botão, sem o contexto minimo. Agora tem
//    template de verdade (tabela, 600px, botão, assinatura do socio) e versão em texto
//    puro, porque cliente que bloqueia imagem ou le no preview precisa dela.
//
// 2. IA PARA A CAIXA DE PROMOÇÃO. Causa medida: o `From` era `noreply@mail.goskip.dev`
//    (dominio do relay da plataforma) com o nome do projeto, e o Reply-To idem. Isso nao
//    e sinal de spam — e de remetente desconhecido. A correcao de fundo e mandar pelo
//    SMTP da propria benera.com.br (dominio com SPF/MX no Microsoft 365), o que tambem
//    exige DKIM publicado. Enquanto isso nao existe, este arquivo faz o que da pela
//    aplicacao: assunto e remetente com nome humano, Reply-To com endereco da Benera que
//    alguem responde, texto+HTML e um aviso claro de "não é propaganda". O que NAO se
//    resolve por codigo: reputacao de dominio. Isso e DNS e historico de envio.
//
// 3. WHATSAPP. Pedido dele: "deixar possibilidade de gerar link e mandar no WhatsApp".
//    A rota devolve, por pessoa, o `wa_link` (wa.me com a mensagem pronta) e o link
//    individual. Assim o Fábio manda do proprio numero, um por um, sem depender de API
//    de WhatsApp aprovada — e o clique ja cai na conversa certa, com o texto escrito.
//
// O QUE O SERVIDOR NUNCA FAZ: mandar WhatsApp sozinho. Nao ha conector de WhatsApp
// ligado aqui e a regra do dono e clara — envio em massa para terceiro nao sai sem ele
// aprovar. A rota entrega o link pronto; quem aperta enviar e ele.
//
// `enviado` SIGNIFICA "E-MAIL SAIU", nao "a rota respondeu". No modo somente_links ele e
// false de proposito: marcar true ali fez o painel dizer "1 e-mail enviado" quando nada
// saiu (achado no teste de 16/12). Quem manda por WhatsApp nao passou pelo e-mail.
routerAdd(
  'POST',
  '/backend/v1/jornada/projetos/{key}/enviar-links',
  (e) => {
    if (!e.auth) return e.unauthorizedError('Autenticacao necessaria.')
    const key = String(e.request.pathValue('key') || '').trim()
    const body = e.requestInfo().body || {}
    const momento = String(body.momento || 'encerramento')
    if (['abertura', 'encerramento'].indexOf(momento) < 0) {
      return e.badRequestError('momento deve ser abertura ou encerramento.')
    }
    const base = String(body.base || '')
      .trim()
      .replace(/\/+$/, '')
    if (!/^https?:\/\//.test(base)) return e.badRequestError('base do link invalida.')
    const ids = Array.isArray(body.ids) ? body.ids : []
    if (!ids.length) return e.badRequestError('Escolha pelo menos um integrante.')

    // `somente_links` = nao manda e-mail, so devolve os links para copiar/mandar. E o
    // caminho de quem vai pelo WhatsApp, e tambem o que evita gastar o limite de e-mail
    // do relay da plataforma (10 destinatarios por hora — ver o guia de e-mail).
    const somenteLinks = !!body.somente_links

    let projeto = null
    try {
      projeto = $app.findFirstRecordByData('projeto_jornada', 'project_key', key)
    } catch (_) {}
    if (!projeto) return e.json(404, { erro: 'projeto_nao_encontrado' })

    const escolhidos = []
    for (let i = 0; i < ids.length; i++) {
      try {
        const r = $app.findRecordById('jornada_interlocutor', String(ids[i]))
        if (r.getString('project_key') === key) escolhidos.push(r)
      } catch (_) {}
    }
    if (!escolhidos.length) {
      return e.badRequestError('Nenhum integrante deste projeto foi encontrado.')
    }

    let rodada = null
    try {
      const achadas = $app.findRecordsByFilter(
        'pesquisa_rodada',
        'project_key = {:k} && momento = {:m} && status != "encerrada"',
        '-created',
        1,
        0,
        { k: key, m: momento },
      )
      if (achadas.length > 0) rodada = achadas[0]
    } catch (_) {}
    if (!rodada) {
      rodada = new Record($app.findCollectionByNameOrId('pesquisa_rodada'))
      rodada.set('project_key', key)
      rodada.set('project_name', projeto.getString('name'))
      rodada.set('client_name', projeto.getString('client_name'))
      rodada.set('momento', momento)
      rodada.set('instrumento_versao', 1)
      rodada.set('status', 'aberta')
      rodada.set('aberta_em', new Date().toISOString().replace('T', ' ').replace('Z', ''))
      rodada.set('criada_por', e.auth.getString('email') || e.auth.getString('name'))
      $app.save(rodada)
    }

    const porEmail = {}
    try {
      const existentes = $app.findRecordsByFilter(
        'pesquisa_convite',
        'rodada_id = {:r}',
        'created',
        300,
        0,
        { r: rodada.id },
      )
      for (let i = 0; i < existentes.length; i++) {
        porEmail[existentes[i].getString('respondente_email')] = existentes[i]
      }
    } catch (_) {}

    const meta = $app.settings().meta
    const nomeProjeto = projeto.getString('name')
    const nomeCliente = projeto.getString('client_name')
    const nomePesquisa = momento === 'abertura' ? 'onboarding' : 'encerramento'
    const tituloPesquisa =
      momento === 'abertura' ? 'Pesquisa de abertura do projeto' : 'Pesquisa de encerramento'

    const enviados = []
    for (let i = 0; i < escolhidos.length; i++) {
      const p = escolhidos[i]
      const email = p.getString('email')
      const celular = String(p.getString('celular') || '').replace(/\D/g, '')
      let c = porEmail[email] || null
      if (!c) {
        c = new Record($app.findCollectionByNameOrId('pesquisa_convite'))
        c.set('rodada_id', rodada.id)
        c.set('codigo_convite', $security.randomString(32))
        c.set('respondente_nome', p.getString('nome'))
        c.set('respondente_email', email)
        c.set('papel', p.getString('papel') || 'gestor')
        c.set('status', 'pendente')
        c.set('lembretes', 0)
        if (celular) c.set('celular', celular)
        $app.save(c)
        porEmail[email] = c
      } else if (celular && !c.getString('celular')) {
        c.set('celular', celular)
        $app.save(c)
      }

      const link = base + '/f/' + c.getString('codigo_convite')
      const nome = p.getString('nome')
      // NOME EM CAIXA ALTA na planilha vira "Olá, FABIO" no e-mail — parece sistema, nao
      // pessoa. Aqui normaliza para "Fabio" antes de montar qualquer saudacao.
      const bonito = function (s) {
        const t = String(s || '')
          .trim()
          .toLowerCase()
        if (!t) return ''
        return t.charAt(0).toUpperCase() + t.slice(1)
      }
      const primeiro = bonito(nome.split(' ')[0] || nome)
      const empresa = nomeCliente || 'sua empresa'

      // ---- mensagem de WhatsApp, pronta para ele enviar
      const textoWhats =
        'Olá, ' +
        primeiro +
        '. Aqui é o Fábio, da Benera. ' +
        'Sobre o projeto ' +
        nomeProjeto +
        ' (' +
        empresa +
        '): este é o link da ' +
        tituloPesquisa.toLowerCase() +
        '. São poucos minutos, e é o que fecha o que a gente entregou. ' +
        'É pessoal e não precisa repassar: ' +
        link
      const waLink = celular
        ? 'https://wa.me/' +
          (celular.length <= 11 ? '55' + celular : celular) +
          '?text=' +
          encodeURIComponent(textoWhats)
        : 'https://wa.me/?text=' + encodeURIComponent(textoWhats)

      let ok = false
      let erro = ''
      if (!somenteLinks) {
        try {
          // ---- e-mail: HTML com correcao de sanidade minima para cliente de e-mail
          // (tabela em vez de div/flex, largura fixa, estilo inline). Nada de <style>:
          // Gmail e Outlook corporativo descartam folha de estilo.
          const cinza = '#6b7280'
          const tinta = '#111827'
          const html =
            '<div style="display:none;max-height:0;overflow:hidden;opacity:0">Pesquisa de ' +
            nomePesquisa +
            ' do projeto ' +
            nomeProjeto +
            ' — seu link pessoal.</div>' +
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f5f4f0;margin:0;padding:0">' +
            '<tr><td align="center" style="padding:28px 12px">' +
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;border:1px solid #e7e5df;font-family:Arial,Helvetica,sans-serif">' +
            '<tr><td style="padding:26px 32px 0">' +
            '<span style="font-size:15px;font-weight:700;letter-spacing:0.14em;color:' +
            tinta +
            '">BENERA</span>' +
            '<span style="font-size:11px;color:' +
            cinza +
            ';letter-spacing:0.04em"> &nbsp;Consultoria em RH</span>' +
            '</td></tr>' +
            '<tr><td style="padding:22px 32px 0">' +
            '<h1 style="margin:0;font-size:22px;line-height:1.3;color:' +
            tinta +
            ';font-weight:700">' +
            tituloPesquisa +
            '</h1>' +
            '<p style="margin:8px 0 0;font-size:14px;color:' +
            cinza +
            '">' +
            nomeProjeto +
            (nomeCliente ? ' · ' + nomeCliente : '') +
            '</p>' +
            '</td></tr>' +
            '<tr><td style="padding:20px 32px 0">' +
            '<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:' +
            tinta +
            '">Olá, ' +
            primeiro +
            '.</p>' +
            '<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:' +
            tinta +
            '">São poucos minutos e é o que fecha o que a gente entregou neste projeto. Sua leitura é a parte que eu não consigo ver de dentro da Benera.</p>' +
            '<p style="margin:0 0 22px;font-size:15px;line-height:1.6;color:' +
            tinta +
            '">A pesquisa é confidencial e identificada: eu sei quem respondeu, e nada do que você escrever é publicado sem a sua autorização.</p>' +
            '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:' +
            tinta +
            ';border-radius:9px">' +
            '<a href="' +
            link +
            '" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;font-family:Arial,Helvetica,sans-serif">Responder a pesquisa</a>' +
            '</td></tr></table>' +
            '<p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:' +
            cinza +
            '">Se o botão não abrir, copie este endereço no navegador:<br>' +
            '<a href="' +
            link +
            '" style="color:#303AB2;text-decoration:underline;word-break:break-all">' +
            link +
            '</a></p>' +
            '</td></tr>' +
            '<tr><td style="padding:26px 32px 28px">' +
            '<hr style="border:0;border-top:1px solid #e7e5df;margin:0 0 16px">' +
            '<p style="margin:0;font-size:13px;line-height:1.6;color:' +
            tinta +
            '">Um abraço,<br><b>Fábio Forcassin</b><br>' +
            '<span style="color:' +
            cinza +
            ';font-size:12px">Sócio-fundador · Benera Consultoria em RH</span></p>' +
            '<p style="margin:12px 0 0;font-size:11px;color:' +
            cinza +
            '">Este link é pessoal e seu — não precisa repassar. É uma mensagem sobre um projeto do qual você participou, não é divulgação.</p>' +
            '</td></tr>' +
            '</table>' +
            '<p style="margin:14px 0 0;font-size:11px;color:#9ca3af;font-family:Arial,Helvetica,sans-serif">Benera Consultoria em RH · benera.com.br</p>' +
            '</td></tr></table>'

          const texto =
            'Olá, ' +
            primeiro +
            '.\n\n' +
            'São poucos minutos e é o que fecha o que a gente entregou no projeto ' +
            nomeProjeto +
            '. Sua leitura é a parte que eu não consigo ver de dentro da Benera.\n\n' +
            'A pesquisa é confidencial e identificada: eu sei quem respondeu, e nada do que você escrever é publicado sem a sua autorização.\n\n' +
            'Responder: ' +
            link +
            '\n\n' +
            'Este link é pessoal e seu — não precisa repassar.\n\n' +
            'Um abraço,\nFábio Forcassin\nSócio-fundador · Benera Consultoria em RH'

          const msg = new MailerMessage({
            from: { address: meta.senderAddress, name: 'Fábio Forcassin · Benera' },
            to: [{ address: email }],
            // assunto curto e sem cara de marketing: "Pesquisa de X" com travessao ja
            // virou "RE: [EXTERNAL]" em caixa corporativa. Nome + projeto basta.
            subject: 'Sua opinião · ' + nomeProjeto,
            html: html,
            text: texto,
            headers: {
              // resposta cai numa caixa que a Benera le de verdade
              'Reply-To': 'fabio.forcassin@benera.com.br',
              'List-Unsubscribe': '<mailto:fabio.forcassin@benera.com.br?subject=descadastrar>',
            },
          })
          $app.newMailClient().send(msg)
          ok = true
        } catch (err) {
          ok = false
          erro = String((err && err.message) || err)
        }
      }

      try {
        c.set('envio_email', ok)
        if (!c.getBool('envio_whats')) c.set('envio_whats', false)
        $app.save(c)
      } catch (_) {}

      enviados.push({
        id: c.id,
        nome: nome,
        email: email,
        celular: celular,
        link: link,
        wa_link: waLink,
        wa_texto: textoWhats,
        enviado: ok,
        erro: erro,
      })
    }

    return e.json(200, {
      rodada_id: rodada.id,
      somente_links: somenteLinks,
      enviados: enviados,
    })
  },
  $apis.requireAuth(),
)
