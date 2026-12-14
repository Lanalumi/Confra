export interface PessoaResumoFinanceiro {
  id: string;
  nome: string;
}

export interface DivisaoItemFatia {
  id?: string;
  quantidade: number;
  pessoaIds: string[];
}

export interface ItemParaCompensacao {
  nome: string;
  quantidade: number;
  preco: number;
  compradoPor?: PessoaResumoFinanceiro[];
  compradoPorIds?: string[];
  divididoPor?: PessoaResumoFinanceiro[];
  divididoPorIds?: string[];
  divisoes?: DivisaoItemFatia[];
}

export interface ObrigacaoPagamento {
  key: string;
  pagadorNome: string;
  recebedorNome: string;
  valor: number;
  itensNomes: string[];
}

export function getDivisoesEfetivas(
  item: ItemParaCompensacao,
  pagadoresPadraoIds: string[],
): DivisaoItemFatia[] {
  if (item.divisoes && item.divisoes.length > 0) {
    const somaFatias = item.divisoes.reduce(
      (acc, f) => acc + Math.max(0, Number(f.quantidade || 0)),
      0,
    );
    const restante = Math.max(0, Number(item.quantidade || 0) - somaFatias);

    const normalizadas: DivisaoItemFatia[] = item.divisoes
      .filter((f) => Number(f.quantidade || 0) > 0 && f.pessoaIds.length > 0)
      .map((f, idx) => ({
        id: f.id ?? `fatia-${idx}`,
        quantidade: Number(f.quantidade),
        pessoaIds: f.pessoaIds,
      }));

    if (restante > 0.0001) {
      const idsRestante =
        pagadoresPadraoIds.length > 0
          ? pagadoresPadraoIds
          : Array.from(new Set(normalizadas.flatMap((f) => f.pessoaIds)));

      if (idsRestante.length > 0) {
        normalizadas.push({
          id: "fatia-restante",
          quantidade: restante,
          pessoaIds: idsRestante,
        });
      }
    }

    return normalizadas;
  }

  const idsFallback =
    item.divididoPorIds && item.divididoPorIds.length > 0
      ? item.divididoPorIds
      : item.divididoPor && item.divididoPor.length > 0
        ? item.divididoPor.map((p) => p.id)
        : pagadoresPadraoIds;

  if (idsFallback.length === 0) return [];

  return [
    {
      id: "fatia-unica",
      quantidade: Number(item.quantidade || 0),
      pessoaIds: idsFallback,
    },
  ];
}

export function calcularObrigacoesPagamento(
  listaItens: ItemParaCompensacao[],
  pagadoresPadrao: PessoaResumoFinanceiro[],
  todasPessoas: PessoaResumoFinanceiro[],
): ObrigacaoPagamento[] {
  const getNome = (id: string) =>
    todasPessoas.find((p) => p.id === id)?.nome ?? "Pessoa";

  const pagadoresPadraoIds = pagadoresPadrao.map((p) => p.id);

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

    const precoUnitario = Number(item.preco || 0);
    if (precoUnitario <= 0) continue;

    const fatias = getDivisoesEfetivas(item, pagadoresPadraoIds);
    if (fatias.length === 0) continue;

    for (const fatia of fatias) {
      const pagadoresDaFatia = todasPessoas.filter((p) =>
        fatia.pessoaIds.includes(p.id),
      );
      if (pagadoresDaFatia.length === 0 || fatia.quantidade <= 0) continue;

      const valorFatia = precoUnitario * fatia.quantidade;
      const parcelaPorPagador = valorFatia / pagadoresDaFatia.length;
      const fatiaPorComprador = parcelaPorPagador / compradorIds.length;

      for (const pagador of pagadoresDaFatia) {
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
