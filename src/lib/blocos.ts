/* Blocos das duas pesquisas — fonte UNICA.
 *
 * POR QUE ESTE ARQUIVO EXISTE (16/12): os blocos viviam copiados no Formulario e na
 * previa (/paginas). Duas copias divergem — foi o que aconteceu com a abertura. Agora
 * os dois importam daqui, e uma mudanca de titulo, intro ou composicao aparece nos dois.
 *
 * POR QUE POR CODIGO, E NAO POR DIMENSAO: agrupar por dimensao jogava todas as perguntas
 * abertas no primeiro bloco (a dimensao 'aberto' e uma so). Se um item nao couber em
 * nenhum bloco, ele cai no ULTIMO — nunca desaparece.
 *
 * `caixa` marca o bloco que nao tem pergunta: e uma caixa de texto geral, para o que nao
 * caberia em nota. Ela nao entra na conta do BSE e nunca e obrigatoria.
 */
export interface Bloco {
  titulo: string
  intro: string
  comentario: boolean
  caixa?: boolean
  codigos: string[]
}

export const CODIGO_CAIXA_GERAL = 'geral'

export const BLOCOS_ENCERRAMENTO: Bloco[] = [
  {
    titulo: 'Sobre o resultado',
    intro:
      'Para começar, o que ficou de concreto. Esta é a parte que a Benera olha primeiro — e a que mais muda o próximo projeto.',
    comentario: true,
    codigos: ['q02', 'q02b', 'q03', 'q04', 'q05'],
  },
  {
    titulo: 'Sobre a entrega',
    intro:
      'Agora as entregas técnicas: escopo, qualidade do material, se o que foi prometido apareceu de fato. Avalie pelo que você viu, não pelo que combinamos.',
    comentario: true,
    codigos: ['q06', 'q07', 'q08', 'q09'],
  },
  {
    titulo: 'Sobre a condução',
    intro:
      'Aqui é sobre como foi trabalhar com a gente — relação, ritmo, clareza na comunicação. Não é sobre o resultado; é sobre o caminho.',
    comentario: true,
    codigos: ['q10', 'q11', 'q12', 'q12b', 'q13'],
  },
  {
    titulo: 'Para fechar',
    intro:
      'Uma pergunta aberta e o espaço para o que não caberia em nota. O que você escrever aqui é o que vira ação.',
    comentario: true,
    // q16 (opt-in de depoimento) saiu do instrumento em 0014 — pedido do dono: a
    // autorizacao de publicacao ja existe na abertura, como checkbox do convite.
    codigos: ['q14', 'q15'],
  },
  {
    titulo: 'Feedback geral',
    intro:
      'Último bloco, sem pergunta: um espaço aberto para o que não coube nas perguntas acima. Pode ser uma sugestão, um incômodo, uma ideia — ou nada.',
    comentario: false,
    caixa: true,
    codigos: [],
  },
]

export const BLOCOS_ONBOARDING: Bloco[] = [
  {
    titulo: 'Começando',
    intro:
      'Antes de começar, queremos saber o ponto de partida: o que motivou o projeto e o que seria sucesso para você.',
    comentario: true,
    codigos: ['a01', 'a02', 'a03'],
  },
  {
    titulo: 'O que pode atrapalhar',
    intro:
      'A última parte: o que pode dificultar o caminho. Dizer isso agora é o que evita surpresa depois.',
    comentario: true,
    codigos: ['a04', 'a05', 'a06'],
  },
]

export function baseDe(momento: 'abertura' | 'encerramento'): Bloco[] {
  return momento === 'abertura' ? BLOCOS_ONBOARDING : BLOCOS_ENCERRAMENTO
}

/** Junta o desenho dos blocos com os itens que o respondente realmente ve. */
export function montarBlocos(
  momento: 'abertura' | 'encerramento',
  itens: { codigo: string }[],
): (Bloco & { itens: any[] })[] {
  const base = baseDe(momento)
  const usados = new Set<string>()
  const out = base.map((b) => {
    const achados = itens.filter((i) => b.codigos.includes(i.codigo))
    achados.forEach((i) => usados.add(i.codigo))
    return { ...b, itens: achados as any[] }
  })
  const restantes = itens.filter((i) => !usados.has(i.codigo))
  if (restantes.length) {
    // o que nao tem bloco cai no ultimo bloco DE PERGUNTAS (nunca na caixa geral)
    let alvo = out.length - 1
    for (let i = out.length - 1; i >= 0; i--) {
      if (!out[i].caixa) {
        alvo = i
        break
      }
    }
    if (out[alvo]) out[alvo].itens.push(...(restantes as any[]))
  }
  // bloco de caixa nao depende de item: fica mesmo vazio
  return out.filter((b) => b.caixa || b.itens.length > 0)
}
