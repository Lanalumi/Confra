export interface PessoaResumoFinanceiro {
  id: string;
  nome: string;
}

export interface ItemParaCompensacao {
  nome: string;
  quantidade: number;
  preco: number;
  compradoPor?: PessoaResumoFinanceiro[];
  compradoPorIds?: string[];
  divididoPor?: PessoaResumoFinanceiro[];
  divididoPorIds?: string[];
}

export interface ObrigacaoPagamento {
  key: string;
  pagadorNome: string;
  recebedorNome: string;
  valor: number;
  itensNomes: string[];
}

export function calcularObrigacoesPagamento(
  listaItens: ItemParaCompensacao[],
  pagadoresPadrao: PessoaResumoFinanceiro[],
  todasPessoas: PessoaResumoFinanceiro[],
): ObrigacaoPagamento[] {
  const getNome = (id: string) =>
    todasPessoas.find((p) => p.id === id)?.nome ?? "Pessoa";

  const bruto = new Map<
    string,
    {
      devedorId: string;
      devedorNome: string;
      credorId: string;
      credorNome: string;
      valor: number;
      itensNomes: string[];
    }
  >();

  for (const item of listaItens) {
    const compradorIds =
      item.compradoPorIds && item.compradoPorIds.length > 0
        ? item.compradoPorIds
        : (item.compradoPor?.map((p) => p.id) ?? []);

    if (compradorIds.length === 0) continue;

    const itemDivIds =
      item.divididoPorIds && item.divididoPorIds.length > 0
        ? item.divididoPorIds
        : (item.divididoPor?.map((p) => p.id) ?? []);

    const pagadoresDoItem =
      itemDivIds.length > 0
        ? todasPessoas.filter((p) => itemDivIds.includes(p.id))
        : pagadoresPadrao;

    if (pagadoresDoItem.length === 0) continue;

    const subtotal = Number(item.preco || 0) * Number(item.quantidade || 1);
    const parcelaPorPagador = subtotal / pagadoresDoItem.length;
    const fatiaPorComprador = parcelaPorPagador / compradorIds.length;

    for (const pagador of pagadoresDoItem) {
      for (const compradorId of compradorIds) {
        if (pagador.id === compradorId || fatiaPorComprador <= 0) continue;

        const credorNome =
          item.compradoPor?.find((p) => p.id === compradorId)?.nome ??
          getNome(compradorId);

        const key = `${pagador.id}->${compradorId}`;
        const atual = bruto.get(key);
        if (atual) {
          atual.valor += fatiaPorComprador;
          if (!atual.itensNomes.includes(item.nome)) {
            atual.itensNomes.push(item.nome);
          }
        } else {
          bruto.set(key, {
            devedorId: pagador.id,
            devedorNome: pagador.nome,
            credorId: compradorId,
            credorNome,
            valor: fatiaPorComprador,
            itensNomes: [item.nome],
          });
        }
      }
    }
  }

  const paresVisitados = new Set<string>();
  const resultado: ObrigacaoPagamento[] = [];

  for (const [key, entryA] of bruto.entries()) {
    const parOrdenado = [entryA.devedorId, entryA.credorId].sort().join("--");
    if (paresVisitados.has(parOrdenado)) continue;
    paresVisitados.add(parOrdenado);

    const reverseKey = `${entryA.credorId}->${entryA.devedorId}`;
    const entryB = bruto.get(reverseKey);
    const diferenca = entryA.valor - (entryB?.valor ?? 0);

    if (Math.abs(diferenca) < 0.005) continue;

    if (diferenca > 0) {
      resultado.push({
        key,
        pagadorNome: entryA.devedorNome,
        recebedorNome: entryA.credorNome,
        valor: diferenca,
        itensNomes: Array.from(
          new Set([...entryA.itensNomes, ...(entryB?.itensNomes ?? [])]),
        ),
      });
    } else {
      resultado.push({
        key: reverseKey,
        pagadorNome: entryB!.devedorNome,
        recebedorNome: entryB!.credorNome,
        valor: Math.abs(diferenca),
        itensNomes: Array.from(
          new Set([...entryA.itensNomes, ...(entryB?.itensNomes ?? [])]),
        ),
      });
    }
  }

  return resultado;
}
