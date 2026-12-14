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

function getParticipantesDoItem(
  item: ItemParaCompensacao,
  pagadoresPadraoIds: string[],
): string[] {
  const deDivisoes = item.divisoes?.flatMap((f) => f.pessoaIds ?? []) ?? [];
  if (deDivisoes.length > 0) {
    return Array.from(new Set(deDivisoes));
  }

  if (item.divididoPorIds && item.divididoPorIds.length > 0) {
    return Array.from(new Set(item.divididoPorIds));
  }

  if (item.divididoPor && item.divididoPor.length > 0) {
    return Array.from(new Set(item.divididoPor.map((p) => p.id)));
  }

  return Array.from(new Set(pagadoresPadraoIds));
}

export function getDivisoesEfetivas(
  item: ItemParaCompensacao,
  pagadoresPadraoIds: string[],
): DivisaoItemFatia[] {
  const participantes = getParticipantesDoItem(item, pagadoresPadraoIds);
  if (participantes.length === 0) return [];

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
        pessoaIds: Array.from(new Set(f.pessoaIds)),
      }));

    if (restante > 0.0001) {
      normalizadas.push({
        id: "fatia-restante",
        quantidade: restante,
        pessoaIds: participantes,
      });
    }

    return normalizadas;
  }

  return [
    {
      id: "fatia-unica",
      quantidade: Number(item.quantidade || 0),
      pessoaIds: participantes,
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

  const saldoPorPessoa = new Map<
    string,
    { pessoaId: string; nome: string; saldo: number; itens: Set<string> }
  >();

  const garantirPessoa = (id: string) => {
    const atual = saldoPorPessoa.get(id);
    if (atual) return atual;
    const novo = {
      pessoaId: id,
      nome: getNome(id),
      saldo: 0,
      itens: new Set<string>(),
    };
    saldoPorPessoa.set(id, novo);
    return novo;
  };

  for (const item of listaItens) {
    const compradorIds = Array.from(
      new Set(
        item.compradoPorIds && item.compradoPorIds.length > 0
          ? item.compradoPorIds
          : (item.compradoPor?.map((p) => p.id) ?? []),
      ),
    );

    if (compradorIds.length === 0) continue;

    const precoUnitario = Number(item.preco || 0);
    if (precoUnitario <= 0) continue;

    const fatias = getDivisoesEfetivas(item, pagadoresPadraoIds);
    if (fatias.length === 0) continue;

    const totalItem = precoUnitario * Number(item.quantidade || 0);
    const pagoPorComprador = totalItem / compradorIds.length;

    for (const compradorId of compradorIds) {
      const entry = garantirPessoa(compradorId);
      if (item.compradoPor) {
        const nomeRel = item.compradoPor.find(
          (p) => p.id === compradorId,
        )?.nome;
        if (nomeRel) entry.nome = nomeRel;
      }
      entry.saldo += pagoPorComprador;
      entry.itens.add(item.nome);
    }

    for (const fatia of fatias) {
      const participantesDaFatia = Array.from(new Set(fatia.pessoaIds));
      if (participantesDaFatia.length === 0 || fatia.quantidade <= 0) continue;

      const valorFatia = precoUnitario * fatia.quantidade;
      const debitoPorPessoa = valorFatia / participantesDaFatia.length;

      for (const pessoaId of participantesDaFatia) {
        const entry = garantirPessoa(pessoaId);
        entry.saldo -= debitoPorPessoa;
        entry.itens.add(item.nome);
      }
    }
  }

  const devedores = Array.from(saldoPorPessoa.values())
    .filter((p) => p.saldo < -0.005)
    .map((p) => ({
      pessoaId: p.pessoaId,
      nome: p.nome,
      valor: Math.abs(p.saldo),
      itens: p.itens,
    }));

  const credores = Array.from(saldoPorPessoa.values())
    .filter((p) => p.saldo > 0.005)
    .map((p) => ({
      pessoaId: p.pessoaId,
      nome: p.nome,
      valor: p.saldo,
      itens: p.itens,
    }));

  const obrigacoes: ObrigacaoPagamento[] = [];
  let i = 0;
  let j = 0;

  while (i < devedores.length && j < credores.length) {
    const dev = devedores[i];
    const cred = credores[j];
    const transfer = Math.min(dev.valor, cred.valor);

    if (transfer >= 0.005) {
      // Filtra apenas os itens que o devedor realmente consumiu/participou
      // (ou os que o credor comprou, caso o devedor não tenha itens próprios)
      const itensEmComum = Array.from(dev.itens).filter((nomeItem) =>
        cred.itens.has(nomeItem),
      );
      const itensFiltrados =
        itensEmComum.length > 0
          ? itensEmComum
          : dev.itens.size > 0
            ? Array.from(dev.itens)
            : Array.from(cred.itens);

      obrigacoes.push({
        key: `${dev.pessoaId}->${cred.pessoaId}`,
        pagadorNome: dev.nome,
        recebedorNome: cred.nome,
        valor: transfer,
        itensNomes: itensFiltrados,
      });
    }

    dev.valor -= transfer;
    cred.valor -= transfer;

    if (dev.valor < 0.005) i++;
    if (cred.valor < 0.005) j++;
  }

  return obrigacoes;
}
