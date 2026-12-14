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

export interface PagamentoDireto {
  id?: string;
  deId: string;
  paraId: string;
  valor: number;
  descricao?: string | null;
}

export interface ObrigacaoPagamento {
  key: string;
  pagadorId: string;
  pagadorNome: string;
  recebedorId: string;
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
  pagamentosRealizados: PagamentoDireto[] = [],
): ObrigacaoPagamento[] {
  const getNome = (id: string) =>
    todasPessoas.find((p) => p.id === id)?.nome ?? "Pessoa";

  const pagadoresPadraoIds = pagadoresPadrao.map((p) => p.id);

  const saldoPorPessoa = new Map<
    string,
    {
      pessoaId: string;
      nome: string;
      saldo: number;
      itensConsumidos: Set<string>;
      itensComprados: Set<string>;
    }
  >();

  const garantirPessoa = (id: string) => {
    const atual = saldoPorPessoa.get(id);
    if (atual) return atual;
    const novo = {
      pessoaId: id,
      nome: getNome(id),
      saldo: 0,
      itensConsumidos: new Set<string>(),
      itensComprados: new Set<string>(),
    };
    saldoPorPessoa.set(id, novo);
    return novo;
  };

  for (const p of todasPessoas) {
    garantirPessoa(p.id);
  }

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
      entry.itensComprados.add(item.nome);
    }

    for (const fatia of fatias) {
      const participantesDaFatia = Array.from(new Set(fatia.pessoaIds));
      if (participantesDaFatia.length === 0 || fatia.quantidade <= 0) continue;

      const valorFatia = precoUnitario * fatia.quantidade;
      const debitoPorPessoa = valorFatia / participantesDaFatia.length;

      for (const pessoaId of participantesDaFatia) {
        const entry = garantirPessoa(pessoaId);
        entry.saldo -= debitoPorPessoa;
        entry.itensConsumidos.add(item.nome);
      }
    }
  }

  for (const pag of pagamentosRealizados) {
    const valor = Number(pag.valor || 0);
    if (!pag.deId || !pag.paraId || pag.deId === pag.paraId || valor <= 0) {
      continue;
    }
    const pagador = garantirPessoa(pag.deId);
    const recebedor = garantirPessoa(pag.paraId);
    pagador.saldo += valor;
    recebedor.saldo -= valor;
  }

  const devedores = Array.from(saldoPorPessoa.values())
    .filter((p) => p.saldo < -0.005)
    .map((p) => ({
      pessoaId: p.pessoaId,
      nome: p.nome,
      valor: Math.abs(p.saldo),
      itensConsumidos: p.itensConsumidos,
    }));

  const credores = Array.from(saldoPorPessoa.values())
    .filter((p) => p.saldo > 0.005)
    .map((p) => ({
      pessoaId: p.pessoaId,
      nome: p.nome,
      valor: p.saldo,
      itensComprados: p.itensComprados,
    }));

  const obrigacoes: ObrigacaoPagamento[] = [];
  let i = 0;
  let j = 0;

  while (i < devedores.length && j < credores.length) {
    const dev = devedores[i];
    const cred = credores[j];
    const transfer = Math.min(dev.valor, cred.valor);

    if (transfer >= 0.005) {
      const itensEmComum = Array.from(dev.itensConsumidos).filter((nomeItem) =>
        cred.itensComprados.has(nomeItem),
      );
      const itensFiltrados =
        itensEmComum.length > 0
          ? itensEmComum
          : dev.itensConsumidos.size > 0
            ? Array.from(dev.itensConsumidos)
            : Array.from(cred.itensComprados);

      obrigacoes.push({
        key: `${dev.pessoaId}->${cred.pessoaId}`,
        pagadorId: dev.pessoaId,
        pagadorNome: dev.nome,
        recebedorId: cred.pessoaId,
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
