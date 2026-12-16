// 0002 — Instrumento: as perguntas dos dois momentos.
// Semeia so se estiver vazio: rodar de novo nao duplica pergunta.
migrate(
  (app) => {
    const colItem = app.findCollectionByNameOrId('pesquisa_item')
    const jaTem = app.findRecordsByFilter('pesquisa_item', 'id != ""', 'ordem', 1, 0)
    if (jaTem.length > 0) return

    // ENCERRAMENTO — ajustes de 16/12:
    //  q02b MOTIVO DA NOTA, condicional a nps<=8: sem motivo o NPS nao vira acao
    //  q12b SENIORIDADE DA ALOCACAO: mede se o time alocado fez sentido, nao a pessoa
    //  q04 REFORMULADO: "favoravel" puxava a nota; mede investimento x valor
    //  q05 sem "vira case": viesava a resposta aberta e criava consentimento implicito
    //  q16 opt-in EXPLICITO de depoimento, separado da resposta aberta
    const enc = [
      {
        codigo: 'q01',
        pergunta: 'Qual foi o seu papel neste projeto?',
        ajuda: 'Define quais perguntas aparecem a seguir.',
        dimensao: 'contexto',
        tipo: 'opcao',
        opcoes: 'Patrocinador ou decisor|Gestor do projeto|Usuário da entrega',
        ordem: 1,
        obrigatoria: true,
      },
      {
        codigo: 'q02',
        pergunta:
          'De 0 a 10, qual a probabilidade de você recomendar a Benera a um colega com um desafio parecido?',
        ajuda: '',
        dimensao: 'nps',
        tipo: 'escala10',
        rotulo_1: 'Jamais recomendaria',
        rotulo_5: 'Recomendaria com certeza',
        ordem: 2,
        obrigatoria: true,
      },
      {
        codigo: 'q02b',
        pergunta: 'Qual foi o principal motivo da sua nota?',
        ajuda:
          'Uma linha basta. É este campo que vira ação: sem o motivo, a nota não diz o que corrigir.',
        dimensao: 'nps',
        tipo: 'texto',
        condicional: 'nps<=8',
        ordem: 3,
        obrigatoria: true,
      },
      {
        codigo: 'q03',
        pergunta:
          'Em que medida o projeto entregou o resultado de negócio que motivou a contratação?',
        ajuda: '',
        dimensao: 'valor',
        tipo: 'escala5',
        rotulo_1: 'Não entregou',
        rotulo_5: 'Entregou plenamente',
        ordem: 4,
        obrigatoria: true,
      },
      {
        codigo: 'q04',
        pergunta: 'Considerando o investimento feito, o valor entregue pelo projeto foi...',
        ajuda: 'Olhe o que o projeto produziu, não o esforço que deu.',
        dimensao: 'valor',
        tipo: 'escala5',
        rotulo_1: 'Muito abaixo do investimento',
        rotulo_5: 'Muito acima do investimento',
        papel_alvo: 'sponsor',
        ordem: 5,
        obrigatoria: true,
      },
      {
        codigo: 'q05',
        pergunta: 'Em uma frase, qual foi o principal ganho que o projeto trouxe?',
        ajuda: 'O ganho concreto que você levaria hoje para outra pessoa da empresa.',
        dimensao: 'aberto',
        tipo: 'texto',
        ordem: 6,
      },
      {
        codigo: 'q06',
        pergunta: 'A qualidade técnica dos entregáveis atendeu ou superou o esperado?',
        ajuda: '',
        dimensao: 'tecnica',
        tipo: 'escala5',
        rotulo_1: 'Muito abaixo',
        rotulo_5: 'Muito acima',
        ordem: 7,
        obrigatoria: true,
      },
      {
        codigo: 'q07',
        pergunta: 'Os entregáveis chegaram prontos para uso, sem retrabalho relevante?',
        ajuda: '',
        dimensao: 'tecnica',
        tipo: 'escala5',
        rotulo_1: 'Muito retrabalho',
        rotulo_5: 'Prontos para uso',
        ordem: 8,
        obrigatoria: true,
      },
      {
        codigo: 'q08',
        pergunta:
          'O nível de análise e profundidade sustentou as decisões que você precisava tomar?',
        ajuda: '',
        dimensao: 'tecnica',
        tipo: 'escala5',
        rotulo_1: 'Não sustentou',
        rotulo_5: 'Sustentou com folga',
        papel_alvo: 'sponsor',
        ordem: 9,
        obrigatoria: true,
      },
      {
        codigo: 'q09',
        pergunta: 'Os marcos e entregas foram cumpridos nas datas acordadas?',
        ajuda: '',
        dimensao: 'prazo',
        tipo: 'escala5',
        rotulo_1: 'Não foram',
        rotulo_5: 'Sempre',
        ordem: 10,
        obrigatoria: true,
      },
      {
        codigo: 'q10',
        pergunta: 'A comunicação foi clara, tempestiva e na frequência adequada?',
        ajuda: '',
        dimensao: 'conducao',
        tipo: 'escala5',
        rotulo_1: 'Muito falha',
        rotulo_5: 'Muito boa',
        ordem: 11,
        obrigatoria: true,
      },
      {
        codigo: 'q11',
        pergunta: 'Mudanças de escopo e problemas foram tratados com transparência e rapidez?',
        ajuda: '',
        dimensao: 'conducao',
        tipo: 'escala5',
        rotulo_1: 'Nada transparente',
        rotulo_5: 'Muito transparente',
        ordem: 12,
      },
      {
        codigo: 'q12',
        pergunta: 'A equipe demonstrou domínio técnico e capacidade de influenciar decisões?',
        ajuda: '',
        dimensao: 'conducao',
        tipo: 'escala5',
        rotulo_1: 'Não demonstrou',
        rotulo_5: 'Demonstrou com folga',
        ordem: 13,
        obrigatoria: true,
      },
      {
        codigo: 'q12b',
        pergunta: 'A senioridade dos consultores alocados foi adequada ao que o projeto exigia?',
        ajuda:
          'Não é nota sobre uma pessoa: é sobre o time que o projeto recebeu. Sênior abaixo do necessário aparece aqui.',
        dimensao: 'conducao',
        tipo: 'escala5',
        rotulo_1: 'Muito abaixo do necessário',
        rotulo_5: 'Muito acima do necessário',
        ordem: 14,
        obrigatoria: true,
      },
      {
        codigo: 'q13',
        pergunta: 'Quanto esforço você precisou dedicar para obter o que precisava da Benera?',
        ajuda: 'Esforço aqui é o seu tempo e o do seu time, não o nosso.',
        dimensao: 'conducao',
        tipo: 'escala5',
        rotulo_1: 'Esforço mínimo',
        rotulo_5: 'Esforço muito alto',
        ordem: 15,
        obrigatoria: true,
        invertida: true,
      },
      {
        codigo: 'q14',
        pergunta: 'O que deveríamos manter e o que deveríamos mudar?',
        ajuda: 'Duas ou três linhas já bastam.',
        dimensao: 'aberto',
        tipo: 'texto',
        ordem: 16,
      },
      {
        codigo: 'q15',
        pergunta: 'Você consideraria a Benera para o próximo desafio?',
        ajuda: '',
        dimensao: 'contexto',
        tipo: 'opcao',
        opcoes: 'Sim, com certeza|Provavelmente sim|Não sei ainda|Provavelmente não|Não',
        ordem: 17,
        obrigatoria: true,
      },
      {
        codigo: 'q16',
        pergunta: 'Autorizo o uso desta declaração como depoimento, com meu nome e empresa.',
        ajuda:
          'Opcional e independente das suas respostas. Sem esta autorização nada do que você escreveu é publicado.',
        dimensao: 'contexto',
        tipo: 'opcao',
        opcoes: 'Autorizo|Não autorizo',
        ordem: 18,
      },
    ]

    const abe = [
      {
        codigo: 'a01',
        pergunta: 'O que motivou a empresa a buscar este projeto agora?',
        ajuda: 'O gatilho real. Se houver mais de um, liste em ordem de importância.',
        ordem: 1,
        obrigatoria: true,
      },
      {
        codigo: 'a02',
        pergunta: 'O que precisa ter mudado quando o projeto terminar?',
        ajuda: 'A mudança concreta que você quer ver na prática, não o documento entregue.',
        ordem: 2,
        obrigatoria: true,
      },
      {
        codigo: 'a03',
        pergunta: 'Como você vai saber que valeu o investimento?',
        ajuda: 'O critério que você usaria para dizer: "isso funcionou".',
        ordem: 3,
        obrigatoria: true,
      },
      {
        codigo: 'a04',
        pergunta: 'Quais são os três principais riscos para este projeto dar certo?',
        ajuda: 'Inclua riscos internos: tempo do time, dado indisponível, decisão travada.',
        ordem: 4,
      },
      {
        codigo: 'a05',
        pergunta: 'Quem precisa estar envolvido para o projeto andar?',
        ajuda: 'Nome e papel: quem aprova, quem fornece dado, quem pode travar.',
        ordem: 5,
      },
      {
        codigo: 'a06',
        pergunta: 'O que você espera da nossa relação de trabalho?',
        ajuda: 'Cadência, canal, nível de detalhe, o que te incomoda em consultoria.',
        ordem: 6,
      },
    ]

    const grava = (p, momento) => {
      const rec = new Record(colItem)
      rec.set('codigo', p.codigo)
      rec.set('momento', momento)
      rec.set('pergunta', p.pergunta)
      rec.set('ajuda', p.ajuda || '')
      rec.set('dimensao', p.dimensao || 'aberto')
      rec.set('tipo', p.tipo || 'texto')
      rec.set('opcoes', p.opcoes || '')
      rec.set('rotulo_1', p.rotulo_1 || '')
      rec.set('rotulo_5', p.rotulo_5 || '')
      rec.set('papel_alvo', p.papel_alvo || '')
      rec.set('condicional', p.condicional || '')
      rec.set('ordem', p.ordem)
      rec.set('obrigatoria', !!p.obrigatoria)
      rec.set('invertida', !!p.invertida)
      rec.set('ativa', true)
      rec.set('versao', 1)
      app.save(rec)
    }

    for (let i = 0; i < enc.length; i++) grava(enc[i], 'encerramento')
    for (let i = 0; i < abe.length; i++) grava(abe[i], 'abertura')
  },
  () => {},
)
