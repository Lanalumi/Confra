"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { z } from "zod";
import { Button, Card, Modal, Select, Tabs, TextField } from "@/components/ui";
import {
  calcularObrigacoesPagamento,
  DivisaoItemFatia,
  getDivisoesEfetivas,
  ObrigacaoPagamento,
} from "@/utils/compensacao";

type AbaFinanceiro = "ESTADIA" | "MERCADO" | "ESPETO" | "ETC";
type CategoriaItem = "MERCADO" | "ESPETO" | "ETC";
type StatusItem = "COMPRAR" | "COMPRADO" | "BUSCANDO" | "NO_CARRINHO";
type DiaEvento = "SEXTA" | "SABADO" | "DOMINGO";

interface PessoaDTO {
  id: string;
  nome: string;
  diaChegada: DiaEvento;
  horarioChegada: string;
  diaSaida: DiaEvento;
  horarioSaida: string;
  dormir: boolean;
  valorPago: number;
  valorAPagar: number;
}

interface ItemFinanceiroDTO {
  id: string;
  nome: string;
  quantidade: number;
  preco: number;
  status: StatusItem;
  categoria: CategoriaItem;
  compradoPor?: { id: string; nome: string }[];
  compradoPorIds?: string[];
  divididoPor?: { id: string; nome: string }[];
  divididoPorIds?: string[];
  divisoes?: DivisaoItemFatia[];
}

interface PagamentoDTO {
  id: string;
  deId: string;
  paraId: string;
  valor: number;
  categoria: CategoriaItem;
  descricao?: string | null;
  de?: { id: string; nome: string };
  para?: { id: string; nome: string };
}

const ABAS_FINANCEIRO = [
  { value: "ESTADIA" as const, label: "Estadia" },
  { value: "MERCADO" as const, label: "Mercado" },
  { value: "ESPETO" as const, label: "Espeto" },
  { value: "ETC" as const, label: "Etc" },
];

const DIA_LABELS: Record<DiaEvento, string> = {
  SEXTA: "Sexta",
  SABADO: "Sábado",
  DOMINGO: "Domingo",
};

const itemFinanceiroSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do item."),
  quantidade: z.coerce
    .number()
    .positive("A quantidade deve ser maior que zero."),
  preco: z.coerce.number().min(0, "O preço não pode ser negativo."),
  compradoPorIds: z.array(z.string()),
  divididoPorIds: z.array(z.string()),
  divisoes: z.array(
    z.object({
      id: z.string().optional(),
      quantidade: z.coerce
        .number()
        .positive("Quantidade da fatia deve ser > 0."),
      pessoaIds: z.array(z.string()).min(1, "Selecione ao menos 1 pessoa."),
    }),
  ),
});

type ItemFinanceiroFormValues = z.infer<typeof itemFinanceiroSchema>;

function formatCurrency(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function getItemCompradorIds(item: ItemFinanceiroDTO): string[] {
  if (item.compradoPorIds && item.compradoPorIds.length > 0) {
    return item.compradoPorIds;
  }
  if (item.compradoPor && item.compradoPor.length > 0) {
    return item.compradoPor.map((p) => p.id);
  }
  return [];
}

function getItemDivisaoIds(item: ItemFinanceiroDTO): string[] {
  if (item.divididoPorIds && item.divididoPorIds.length > 0) {
    return item.divididoPorIds;
  }
  if (item.divididoPor && item.divididoPor.length > 0) {
    return item.divididoPor.map((p) => p.id);
  }
  return [];
}

async function fetchPessoas(): Promise<PessoaDTO[]> {
  const res = await fetch("/api/pessoas", { cache: "no-store" });
  if (!res.ok) throw new Error("Falha ao carregar pessoas.");
  return res.json();
}

async function fetchItens(): Promise<ItemFinanceiroDTO[]> {
  const res = await fetch("/api/itens", { cache: "no-store" });
  if (!res.ok) throw new Error("Falha ao carregar itens.");
  return res.json();
}

async function fetchPagamentos(): Promise<PagamentoDTO[]> {
  const res = await fetch("/api/pagamentos", { cache: "no-store" });
  if (!res.ok) throw new Error("Falha ao carregar pagamentos.");
  return res.json();
}

export default function FinanceiroPage() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AbaFinanceiro>("ESTADIA");
  const [selectedPessoa, setSelectedPessoa] = useState<PessoaDTO | null>(null);

  const [divisaoPorCategoria, setDivisaoPorCategoria] = useState<
    Record<CategoriaItem, string[]>
  >({
    MERCADO: [],
    ESPETO: [],
    ETC: [],
  });
  const [selectAddPessoaId, setSelectAddPessoaId] = useState<
    Record<CategoriaItem, string>
  >({
    MERCADO: "",
    ESPETO: "",
    ETC: "",
  });

  // Form de novo pagamento direto por categoria
  const [pagamentoFormPorCategoria, setPagamentoFormPorCategoria] = useState<
    Record<
      CategoriaItem,
      { deId: string; paraId: string; valor: string; descricao: string }
    >
  >({
    MERCADO: { deId: "", paraId: "", valor: "", descricao: "" },
    ESPETO: { deId: "", paraId: "", valor: "", descricao: "" },
    ETC: { deId: "", paraId: "", valor: "", descricao: "" },
  });

  // Modal de CRUD de item
  const [itemModalCategoria, setItemModalCategoria] =
    useState<CategoriaItem | null>(null);
  const [editingItem, setEditingItem] = useState<ItemFinanceiroDTO | null>(
    null,
  );
  const [selectCompradorId, setSelectCompradorId] = useState("");
  const [selectParticipanteId, setSelectParticipanteId] = useState("");

  const [novaFatiaQtd, setNovaFatiaQtd] = useState<number>(1);
  const [novaFatiaPessoaId, setNovaFatiaPessoaId] = useState("");
  const [novaFatiaPessoaIds, setNovaFatiaPessoaIds] = useState<string[]>([]);

  const [itemForm, setItemForm] = useState<ItemFinanceiroFormValues>({
    nome: "",
    quantidade: 1,
    preco: 0,
    compradoPorIds: [],
    divididoPorIds: [],
    divisoes: [],
  });
  const [itemErrors, setItemErrors] = useState<
    Partial<Record<keyof ItemFinanceiroFormValues, string>>
  >({});
  const [confirmDeleteItem, setConfirmDeleteItem] = useState(false);

  const {
    data: pessoas = [],
    isLoading: isLoadingPessoas,
    isError: isErrorPessoas,
  } = useQuery({
    queryKey: ["pessoas"],
    queryFn: fetchPessoas,
  });

  const {
    data: itens = [],
    isLoading: isLoadingItens,
    isError: isErrorItens,
  } = useQuery({
    queryKey: ["itens"],
    queryFn: fetchItens,
  });

  const { data: pagamentos = [] } = useQuery({
    queryKey: ["pagamentos"],
    queryFn: fetchPagamentos,
  });

  const createItemMutation = useMutation({
    mutationFn: async ({
      categoria,
      payload,
    }: {
      categoria: CategoriaItem;
      payload: ItemFinanceiroFormValues;
    }) => {
      const idsDivisaoItem =
        payload.divididoPorIds.length > 0
          ? payload.divididoPorIds
          : divisaoPorCategoria[categoria];

      const res = await fetch("/api/itens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          categoria,
          status: "COMPRADO",
          divididoPorIds: idsDivisaoItem,
        }),
      });
      if (!res.ok) throw new Error("Erro ao criar item.");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itens"] });
      toast.success("Item adicionado e contabilizado!");
      handleCloseItemModal();
    },
    onError: () => {
      toast.error("Não foi possível adicionar o item.");
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({
      id,
      categoria,
      payload,
    }: {
      id: string;
      categoria: CategoriaItem;
      payload: ItemFinanceiroFormValues;
    }) => {
      const idsDivisaoItem =
        payload.divididoPorIds.length > 0
          ? payload.divididoPorIds
          : divisaoPorCategoria[categoria];

      const res = await fetch(`/api/itens/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          categoria,
          status: "COMPRADO",
          divididoPorIds: idsDivisaoItem,
        }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar item.");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itens"] });
      toast.success("Item atualizado!");
      handleCloseItemModal();
    },
    onError: () => {
      toast.error("Não foi possível atualizar o item.");
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/itens/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao excluir item.");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["itens"] });
      toast.success("Item excluído!");
      handleCloseItemModal();
    },
    onError: () => {
      toast.error("Não foi possível excluir o item.");
    },
  });

  const createPagamentoMutation = useMutation({
    mutationFn: async (payload: {
      deId: string;
      paraId: string;
      valor: number;
      categoria: CategoriaItem;
      descricao?: string;
    }) => {
      const res = await fetch("/api/pagamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Erro ao registrar pagamento.");
      }
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["pagamentos"] });
      setPagamentoFormPorCategoria((prev) => ({
        ...prev,
        [variables.categoria]: {
          deId: "",
          paraId: "",
          valor: "",
          descricao: "",
        },
      }));
      toast.success("Pagamento registrado e abatido do saldo!");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Não foi possível registrar o pagamento.");
    },
  });

  const deletePagamentoMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/pagamentos/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao remover pagamento.");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagamentos"] });
      toast.success("Pagamento removido!");
    },
    onError: () => {
      toast.error("Não foi possível remover o pagamento.");
    },
  });

  const isMutatingItem =
    createItemMutation.isPending ||
    updateItemMutation.isPending ||
    deleteItemMutation.isPending;

  const itensMercadoComprados = useMemo(
    () =>
      itens.filter((i) => i.categoria === "MERCADO" && i.status === "COMPRADO"),
    [itens],
  );

  const itensEspeto = useMemo(
    () => itens.filter((i) => i.categoria === "ESPETO"),
    [itens],
  );

  const itensEtc = useMemo(
    () => itens.filter((i) => i.categoria === "ETC"),
    [itens],
  );

  const totalEstadiaPago = useMemo(
    () => pessoas.reduce((acc, p) => acc + Number(p.valorPago || 0), 0),
    [pessoas],
  );

  const totalEstadiaAPagar = useMemo(
    () => pessoas.reduce((acc, p) => acc + Number(p.valorAPagar || 0), 0),
    [pessoas],
  );

  function getPessoaNomeById(id: string): string {
    return (
      pessoas.find((p) => p.id === id)?.nome ??
      editingItem?.compradoPor?.find((p) => p.id === id)?.nome ??
      editingItem?.divididoPor?.find((p) => p.id === id)?.nome ??
      "Pessoa"
    );
  }

  function getTotalCategoria(lista: ItemFinanceiroDTO[]): number {
    return lista.reduce(
      (acc, item) =>
        acc + Number(item.preco || 0) * Number(item.quantidade || 1),
      0,
    );
  }

  function getPagadoresSelecionadosDaCategoria(
    categoria: CategoriaItem,
  ): PessoaDTO[] {
    const manualIds = divisaoPorCategoria[categoria];
    return pessoas.filter((p) => manualIds.includes(p.id));
  }

  function handleAddPessoaDivisao(categoria: CategoriaItem) {
    const pid = selectAddPessoaId[categoria];
    if (!pid) return;

    const current = divisaoPorCategoria[categoria];
    if (current.includes(pid)) {
      toast.warn("Essa pessoa já está selecionada no grupo geral.");
      return;
    }

    setDivisaoPorCategoria((prev) => ({
      ...prev,
      [categoria]: [...prev[categoria], pid],
    }));
    setSelectAddPessoaId((prev) => ({ ...prev, [categoria]: "" }));
  }

  function handleRemovePessoaDivisao(
    categoria: CategoriaItem,
    pessoaId: string,
  ) {
    setDivisaoPorCategoria((prev) => ({
      ...prev,
      [categoria]: prev[categoria].filter((id) => id !== pessoaId),
    }));
  }

  function handleRegistrarPagamentoCategoria(
    e: React.FormEvent,
    categoria: CategoriaItem,
  ) {
    e.preventDefault();
    const form = pagamentoFormPorCategoria[categoria];
    const valorNum = Number(form.valor);

    if (!form.deId || !form.paraId) {
      toast.warn("Selecione quem pagou e quem recebeu.");
      return;
    }
    if (form.deId === form.paraId) {
      toast.warn("Quem pagou e quem recebeu devem ser pessoas diferentes.");
      return;
    }
    if (!valorNum || valorNum <= 0) {
      toast.warn("Informe um valor maior que zero.");
      return;
    }

    createPagamentoMutation.mutate({
      deId: form.deId,
      paraId: form.paraId,
      valor: valorNum,
      categoria,
      descricao: form.descricao.trim() || undefined,
    });
  }

  function handleQuitarObrigacaoDireto(
    categoria: CategoriaItem,
    ob: ObrigacaoPagamento,
  ) {
    createPagamentoMutation.mutate({
      deId: ob.pagadorId,
      paraId: ob.recebedorId,
      valor: Number(ob.valor.toFixed(2)),
      categoria,
      descricao: `Acerto ${categoria.toLowerCase()}`,
    });
  }

  function handleAddCompradorNoItem() {
    if (!selectCompradorId) return;
    if (itemForm.compradoPorIds.includes(selectCompradorId)) {
      toast.warn("Essa pessoa já consta como compradora deste item.");
      return;
    }
    setItemForm((prev) => ({
      ...prev,
      compradoPorIds: [...prev.compradoPorIds, selectCompradorId],
    }));
    setSelectCompradorId("");
  }

  function handleRemoveCompradorNoItem(pessoaId: string) {
    setItemForm((prev) => ({
      ...prev,
      compradoPorIds: prev.compradoPorIds.filter((id) => id !== pessoaId),
    }));
  }

  function handleAddParticipanteNoItem() {
    if (!selectParticipanteId) return;
    if (itemForm.divididoPorIds.includes(selectParticipanteId)) {
      toast.warn("Essa pessoa já está na divisão deste item.");
      return;
    }
    setItemForm((prev) => ({
      ...prev,
      divididoPorIds: [...prev.divididoPorIds, selectParticipanteId],
    }));
    setSelectParticipanteId("");
  }

  function handleRemoveParticipanteNoItem(pessoaId: string) {
    setItemForm((prev) => ({
      ...prev,
      divididoPorIds: prev.divididoPorIds.filter((id) => id !== pessoaId),
    }));
  }

  function handleAddPessoaNaNovaFatia() {
    if (!novaFatiaPessoaId) return;
    if (novaFatiaPessoaIds.includes(novaFatiaPessoaId)) {
      toast.warn("Essa pessoa já está na fatia.");
      return;
    }
    setNovaFatiaPessoaIds((prev) => [...prev, novaFatiaPessoaId]);
    setNovaFatiaPessoaId("");
  }

  function handleRemovePessoaDaNovaFatia(pessoaId: string) {
    setNovaFatiaPessoaIds((prev) => prev.filter((id) => id !== pessoaId));
  }

  function handleAddFatiaNoItem() {
    const qtd = Number(novaFatiaQtd);
    if (!qtd || qtd <= 0) {
      toast.warn("Informe uma quantidade maior que zero para a fatia.");
      return;
    }
    if (novaFatiaPessoaIds.length === 0) {
      toast.warn("Selecione ao menos uma pessoa para essa fatia.");
      return;
    }

    const somaAtual = itemForm.divisoes.reduce(
      (acc, f) => acc + Number(f.quantidade || 0),
      0,
    );
    if (somaAtual + qtd > Number(itemForm.quantidade || 0)) {
      toast.warn(
        "A soma das quantidades das fatias não pode ultrapassar a quantidade total do item.",
      );
      return;
    }

    const nova: DivisaoItemFatia = {
      id: `${Date.now()}-${itemForm.divisoes.length}`,
      quantidade: qtd,
      pessoaIds: novaFatiaPessoaIds,
    };

    setItemForm((prev) => ({
      ...prev,
      divisoes: [...prev.divisoes, nova],
    }));
    setNovaFatiaQtd(1);
    setNovaFatiaPessoaIds([]);
    setNovaFatiaPessoaId("");
  }

  function handleRemoveFatiaNoItem(index: number) {
    setItemForm((prev) => ({
      ...prev,
      divisoes: prev.divisoes.filter((_, idx) => idx !== index),
    }));
  }

  function handleOpenCreateItem(categoria: CategoriaItem) {
    setItemModalCategoria(categoria);
    setEditingItem(null);
    setSelectCompradorId("");
    setSelectParticipanteId("");
    setNovaFatiaQtd(1);
    setNovaFatiaPessoaId("");
    setNovaFatiaPessoaIds([]);
    setItemForm({
      nome: "",
      quantidade: 1,
      preco: 0,
      compradoPorIds: [],
      divididoPorIds: [],
      divisoes: [],
    });
    setItemErrors({});
    setConfirmDeleteItem(false);
  }

  function handleOpenEditItem(
    categoria: CategoriaItem,
    item: ItemFinanceiroDTO,
  ) {
    setItemModalCategoria(categoria);
    setEditingItem(item);
    setSelectCompradorId("");
    setSelectParticipanteId("");
    setNovaFatiaQtd(1);
    setNovaFatiaPessoaId("");
    setNovaFatiaPessoaIds([]);
    setItemForm({
      nome: item.nome,
      quantidade: item.quantidade,
      preco: item.preco,
      compradoPorIds: getItemCompradorIds(item),
      divididoPorIds: getItemDivisaoIds(item),
      divisoes: item.divisoes ?? [],
    });
    setItemErrors({});
    setConfirmDeleteItem(false);
  }

  function handleCloseItemModal() {
    if (isMutatingItem) return;
    setItemModalCategoria(null);
    setEditingItem(null);
    setSelectCompradorId("");
    setSelectParticipanteId("");
    setNovaFatiaQtd(1);
    setNovaFatiaPessoaId("");
    setNovaFatiaPessoaIds([]);
    setItemErrors({});
    setConfirmDeleteItem(false);
  }

  function handleSubmitItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemModalCategoria) return;

    const parsed = itemFinanceiroSchema.safeParse(itemForm);
    if (!parsed.success) {
      const fieldErrors: Partial<
        Record<keyof ItemFinanceiroFormValues, string>
      > = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ItemFinanceiroFormValues | undefined;
        if (key && !fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      setItemErrors(fieldErrors);
      toast.warn("Verifique os campos do item antes de salvar.");
      return;
    }

    if (editingItem) {
      updateItemMutation.mutate({
        id: editingItem.id,
        categoria: itemModalCategoria,
        payload: parsed.data,
      });
    } else {
      createItemMutation.mutate({
        categoria: itemModalCategoria,
        payload: parsed.data,
      });
    }
  }

  function handleDeleteItem() {
    if (!editingItem) return;
    if (!confirmDeleteItem) {
      setConfirmDeleteItem(true);
      return;
    }
    deleteItemMutation.mutate(editingItem.id);
  }

  const pessoaOptions = useMemo(
    () => pessoas.map((p) => ({ value: p.id, label: p.nome })),
    [pessoas],
  );

  function renderSecaoItensComDivisao(
    categoria: CategoriaItem,
    titulo: string,
    descricao: string,
    lista: ItemFinanceiroDTO[],
    textoBotaoNovo: string,
  ) {
    const total = getTotalCategoria(lista);
    const pagadoresSelecionados =
      getPagadoresSelecionadosDaCategoria(categoria);
    const valorPorPessoa =
      pagadoresSelecionados.length > 0
        ? total / pagadoresSelecionados.length
        : 0;

    const pagamentosDaCategoria = pagamentos.filter(
      (p) => p.categoria === categoria,
    );

    const obrigacoes = calcularObrigacoesPagamento(
      lista,
      pagadoresSelecionados,
      pessoas,
      pagamentosDaCategoria,
    );

    const optionsDisponiveis = pessoas
      .filter((p) => !pagadoresSelecionados.some((sel) => sel.id === p.id))
      .map((p) => ({ value: p.id, label: p.nome }));

    const formPag = pagamentoFormPorCategoria[categoria];

    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-gray-900">{titulo}</h2>
            <p className="text-sm text-gray-600">{descricao}</p>
          </div>
          <Button type="button" onClick={() => handleOpenCreateItem(categoria)}>
            {textoBotaoNovo}
          </Button>
        </div>

        {/* Resumo Total + Grupo Geral da Aba */}
        <Card className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <span className="block text-xs text-gray-500">Total da aba</span>
              <strong className="text-xl font-bold text-gray-900">
                {formatCurrency(total)}
              </strong>
            </div>
            <div>
              <span className="block text-xs text-gray-500">
                Grupo geral da aba ({pagadoresSelecionados.length})
              </span>
              <strong className="text-base font-semibold text-gray-900">
                {pagadoresSelecionados.length > 0
                  ? `${pagadoresSelecionados.length} ${
                      pagadoresSelecionados.length === 1 ? "pessoa" : "pessoas"
                    }`
                  : "Nenhum selecionado"}
              </strong>
            </div>
            <div>
              <span className="block text-xs text-gray-500">
                Média pelo grupo geral
              </span>
              <strong className="text-xl font-bold text-indigo-600">
                {formatCurrency(valorPorPessoa)}
              </strong>
            </div>
          </div>

          <div className="space-y-3 border-t border-gray-100 pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Select
                  label="Grupo geral da aba (usado quando o item não tem divisão própria)"
                  placeholder="Selecione uma pessoa cadastrada"
                  options={optionsDisponiveis}
                  value={selectAddPessoaId[categoria]}
                  onChange={(e) =>
                    setSelectAddPessoaId((prev) => ({
                      ...prev,
                      [categoria]: e.target.value,
                    }))
                  }
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleAddPessoaDivisao(categoria)}
                disabled={!selectAddPessoaId[categoria]}
              >
                + Incluir pessoa
              </Button>
            </div>

            {pagadoresSelecionados.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pagadoresSelecionados.map((pessoa) => (
                  <span
                    key={pessoa.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800"
                  >
                    <span>{pessoa.nome}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleRemovePessoaDivisao(categoria, pessoa.id)
                      }
                      className="leading-none font-bold text-indigo-600 hover:text-red-600"
                      aria-label={`Remover ${pessoa.nome} da divisão`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Resumo Líquido Compensado + Quitação Rápida */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">
              Resumo líquido: quem paga e para quem
            </h3>
            <span className="text-xs text-gray-500">
              Já desconta pagamentos realizados
            </span>
          </div>

          {obrigacoes.length === 0 ? (
            <p className="text-xs text-gray-500">
              Nenhuma pendência líquida entre as pessoas nesta aba.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {obrigacoes.map((ob) => (
                <div
                  key={ob.key}
                  className="flex flex-col gap-2 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <strong className="text-gray-900">{ob.pagadorNome}</strong>{" "}
                    <span className="text-gray-600">paga para</span>{" "}
                    <strong className="text-emerald-700">
                      {ob.recebedorNome}
                    </strong>
                    {ob.itensNomes.length > 0 && (
                      <span className="block text-xs text-gray-500">
                        Itens: {ob.itensNomes.join(", ")}
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <strong className="text-base font-bold text-gray-900">
                      {formatCurrency(ob.valor)}
                    </strong>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleQuitarObrigacaoDireto(categoria, ob)}
                      disabled={createPagamentoMutation.isPending}
                    >
                      Quitar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Registrar Pagamentos / Pix já Realizados */}
        <Card className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              Pagamentos / Pix realizados
            </h3>
            <p className="text-xs text-gray-500">
              Registre transferências parciais ou totais já feitas entre pessoas
              para abater do saldo líquido.
            </p>
          </div>

          <form
            onSubmit={(e) => handleRegistrarPagamentoCategoria(e, categoria)}
            className="grid grid-cols-1 items-end gap-3 sm:grid-cols-4"
          >
            <Select
              label="Quem pagou"
              placeholder="Selecione"
              options={pessoaOptions}
              value={formPag.deId}
              onChange={(e) =>
                setPagamentoFormPorCategoria((prev) => ({
                  ...prev,
                  [categoria]: { ...prev[categoria], deId: e.target.value },
                }))
              }
            />

            <Select
              label="Para quem"
              placeholder="Selecione"
              options={pessoaOptions}
              value={formPag.paraId}
              onChange={(e) =>
                setPagamentoFormPorCategoria((prev) => ({
                  ...prev,
                  [categoria]: { ...prev[categoria], paraId: e.target.value },
                }))
              }
            />

            <TextField
              label="Valor (R$)"
              type="number"
              step="0.01"
              min="0"
              placeholder="0,00"
              value={formPag.valor}
              onChange={(e) =>
                setPagamentoFormPorCategoria((prev) => ({
                  ...prev,
                  [categoria]: { ...prev[categoria], valor: e.target.value },
                }))
              }
            />

            <Button type="submit" isLoading={createPagamentoMutation.isPending}>
              + Registrar pagamento
            </Button>
          </form>

          {pagamentosDaCategoria.length > 0 && (
            <div className="divide-y divide-gray-100 border-t border-gray-100 pt-3">
              {pagamentosDaCategoria.map((pag) => {
                const deNome = pag.de?.nome ?? getPessoaNomeById(pag.deId);
                const paraNome =
                  pag.para?.nome ?? getPessoaNomeById(pag.paraId);
                return (
                  <div
                    key={pag.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div>
                      <strong className="text-gray-900">{deNome}</strong>{" "}
                      <span className="text-gray-600">pagou para</span>{" "}
                      <strong className="text-emerald-700">{paraNome}</strong>
                      {pag.descricao && (
                        <span className="text-gray-500">
                          {" "}
                          ({pag.descricao})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <strong className="text-gray-900">
                        {formatCurrency(Number(pag.valor || 0))}
                      </strong>
                      <button
                        type="button"
                        onClick={() => deletePagamentoMutation.mutate(pag.id)}
                        className="font-medium text-red-600 hover:text-red-800"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Lista de Cards de Itens */}
        {isLoadingItens ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-xl border border-gray-200 bg-white p-4"
              />
            ))}
          </div>
        ) : isErrorItens ? (
          <Card className="space-y-3 py-8 text-center">
            <p className="text-sm font-medium text-red-600">
              Não foi possível carregar os itens.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                queryClient.invalidateQueries({ queryKey: ["itens"] })
              }
            >
              Tentar novamente
            </Button>
          </Card>
        ) : lista.length === 0 ? (
          <Card className="space-y-3 py-8 text-center">
            <p className="text-sm text-gray-600">
              Nenhum item encontrado nesta aba.
            </p>
            <Button
              type="button"
              onClick={() => handleOpenCreateItem(categoria)}
            >
              {textoBotaoNovo}
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((item) => {
              const subtotal =
                Number(item.preco || 0) * Number(item.quantidade || 1);
              const compradorIds = getItemCompradorIds(item);
              const compradoresNomes = compradorIds.map((id) =>
                getPessoaNomeById(id),
              );
              const fatiasEfetivas = getDivisoesEfetivas(
                item,
                pagadoresSelecionados.map((p) => p.id),
              );

              return (
                <Card
                  key={item.id}
                  onClick={() => handleOpenEditItem(categoria, item)}
                  className="flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-gray-900">
                        {item.nome}
                      </h3>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                        Qtd: {item.quantidade}
                      </span>
                    </div>

                    <p className="text-xs text-gray-600">
                      Compraram:{" "}
                      <strong className="text-gray-900">
                        {compradoresNomes.length > 0
                          ? compradoresNomes.join(", ")
                          : "Não informado"}
                      </strong>
                    </p>

                    {fatiasEfetivas.length > 0 && (
                      <div className="space-y-1 pt-1">
                        {fatiasEfetivas.map((f, idx) => (
                          <p
                            key={f.id ?? idx}
                            className="rounded bg-indigo-50/80 px-2 py-1 text-[11px] text-indigo-800"
                          >
                            <strong>{f.quantidade}</strong> un. para{" "}
                            <strong>{f.pessoaIds.length}</strong>{" "}
                            {f.pessoaIds.length === 1 ? "pessoa" : "pessoas"} (
                            {f.pessoaIds.map(getPessoaNomeById).join(", ")})
                          </p>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-sm">
                    <span className="text-xs text-gray-500">
                      Unit.: {formatCurrency(Number(item.preco || 0))}
                    </span>
                    <strong className="text-gray-900">
                      {formatCurrency(subtotal)}
                    </strong>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const compradoresDisponiveisOptions = pessoas
    .filter((p) => !itemForm.compradoPorIds.includes(p.id))
    .map((p) => ({ value: p.id, label: p.nome }));

  const participantesDisponiveisOptions = pessoas
    .filter((p) => !itemForm.divididoPorIds.includes(p.id))
    .map((p) => ({ value: p.id, label: p.nome }));

  const fatiaPessoasOptions = pessoas
    .filter((p) => !novaFatiaPessoaIds.includes(p.id))
    .map((p) => ({ value: p.id, label: p.nome }));

  const somaFatiasModal = itemForm.divisoes.reduce(
    (acc, f) => acc + Number(f.quantidade || 0),
    0,
  );
  const restanteModal = Math.max(
    0,
    Number(itemForm.quantidade || 0) - somaFatiasModal,
  );

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            ← Voltar para Home
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            Financeiro
          </h1>
          <p className="text-sm text-gray-600">
            Controle de Estadia, Mercado (itens comprados), Espeto e Etc, com
            rateio por participantes, abatimento de pagamentos e acerto líquido.
          </p>
        </div>

        <Tabs
          tabs={ABAS_FINANCEIRO}
          activeTab={activeTab}
          onChange={(tab) => setActiveTab(tab)}
        />

        {activeTab === "ESTADIA" && (
          <section aria-label="Financeiro - Estadia" className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Card>
                <span className="block text-xs text-gray-500">
                  Total pago na estadia
                </span>
                <strong className="text-xl font-bold text-emerald-700">
                  {formatCurrency(totalEstadiaPago)}
                </strong>
              </Card>
              <Card>
                <span className="block text-xs text-gray-500">
                  Total a pagar / em aberto na estadia
                </span>
                <strong className="text-xl font-bold text-gray-900">
                  {formatCurrency(totalEstadiaAPagar)}
                </strong>
              </Card>
            </div>

            {isLoadingPessoas ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-32 animate-pulse rounded-xl border border-gray-200 bg-white p-4"
                  />
                ))}
              </div>
            ) : isErrorPessoas ? (
              <Card className="space-y-3 py-8 text-center">
                <p className="text-sm font-medium text-red-600">
                  Não foi possível carregar as pessoas da estadia.
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    queryClient.invalidateQueries({ queryKey: ["pessoas"] })
                  }
                >
                  Tentar novamente
                </Button>
              </Card>
            ) : pessoas.length === 0 ? (
              <Card className="py-8 text-center">
                <p className="text-sm text-gray-600">
                  Nenhuma pessoa cadastrada na estadia.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pessoas.map((pessoa) => (
                  <Card
                    key={pessoa.id}
                    onClick={() => setSelectedPessoa(pessoa)}
                    className="flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h2 className="text-base font-semibold text-gray-900">
                        {pessoa.nome}
                      </h2>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {DIA_LABELS[pessoa.diaChegada]} →{" "}
                        {DIA_LABELS[pessoa.diaSaida]}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-xs">
                      <span className="text-gray-600">
                        Pago:{" "}
                        <strong className="text-emerald-700">
                          {formatCurrency(Number(pessoa.valorPago || 0))}
                        </strong>
                      </span>
                      <span className="text-gray-600">
                        Deve:{" "}
                        <strong className="text-red-600">
                          {formatCurrency(Number(pessoa.valorAPagar || 0))}
                        </strong>
                      </span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "MERCADO" &&
          renderSecaoItensComDivisao(
            "MERCADO",
            "Mercado — Itens Comprados",
            "Itens de mercado comprados, com rateio entre os participantes e abatimento de pagamentos.",
            itensMercadoComprados,
            "+ Adicionar item de mercado",
          )}

        {activeTab === "ESPETO" &&
          renderSecaoItensComDivisao(
            "ESPETO",
            "Espeto",
            "Itens de espeto com rateio por participantes, abatimento de pagamentos e CRUD completo.",
            itensEspeto,
            "+ Adicionar item de espeto",
          )}

        {activeTab === "ETC" &&
          renderSecaoItensComDivisao(
            "ETC",
            "Etc",
            "Outros itens diversos com rateio por participantes, abatimento de pagamentos e CRUD completo.",
            itensEtc,
            "+ Adicionar item em Etc",
          )}
      </div>

      <Modal
        isOpen={Boolean(selectedPessoa)}
        onClose={() => setSelectedPessoa(null)}
        title={selectedPessoa ? `Resumo — ${selectedPessoa.nome}` : "Resumo"}
        footer={
          <Button
            type="button"
            variant="secondary"
            onClick={() => setSelectedPessoa(null)}
          >
            Fechar
          </Button>
        }
      >
        {selectedPessoa && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Período: <strong>{DIA_LABELS[selectedPessoa.diaChegada]}</strong>{" "}
              ({selectedPessoa.horarioChegada}) até{" "}
              <strong>{DIA_LABELS[selectedPessoa.diaSaida]}</strong> (
              {selectedPessoa.horarioSaida}).
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <span className="block text-xs font-medium text-emerald-800">
                  Quanto pagou
                </span>
                <strong className="text-xl font-bold text-emerald-900">
                  {formatCurrency(Number(selectedPessoa.valorPago || 0))}
                </strong>
              </div>

              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <span className="block text-xs font-medium text-red-800">
                  Quanto deve (a pagar)
                </span>
                <strong className="text-xl font-bold text-red-900">
                  {formatCurrency(Number(selectedPessoa.valorAPagar || 0))}
                </strong>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(itemModalCategoria)}
        onClose={handleCloseItemModal}
        title={
          editingItem
            ? `Editar item (${itemModalCategoria})`
            : `Novo item (${itemModalCategoria ?? ""})`
        }
        size="lg"
        footer={
          <>
            {editingItem && (
              <Button
                type="button"
                variant="danger"
                onClick={handleDeleteItem}
                isLoading={deleteItemMutation.isPending}
                disabled={isMutatingItem}
                className="mr-auto"
              >
                {confirmDeleteItem ? "Confirmar exclusão" : "Excluir"}
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={handleCloseItemModal}
              disabled={isMutatingItem}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              form="financeiro-item-form"
              isLoading={
                createItemMutation.isPending || updateItemMutation.isPending
              }
              disabled={isMutatingItem}
            >
              {editingItem ? "Salvar alterações" : "Salvar item"}
            </Button>
          </>
        }
      >
        <form
          id="financeiro-item-form"
          onSubmit={handleSubmitItem}
          className="space-y-4"
        >
          <TextField
            label="Nome do item"
            placeholder="Ex: Cerveja / Espetinho / Gelo"
            value={itemForm.nome}
            onChange={(e) => {
              setItemForm((prev) => ({ ...prev, nome: e.target.value }));
              if (itemErrors.nome) {
                setItemErrors((prev) => ({ ...prev, nome: undefined }));
              }
            }}
            error={itemErrors.nome}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Quantidade total"
              type="number"
              step="any"
              min="0"
              value={itemForm.quantidade}
              onChange={(e) => {
                setItemForm((prev) => ({
                  ...prev,
                  quantidade: e.target.value as unknown as number,
                }));
                if (itemErrors.quantidade) {
                  setItemErrors((prev) => ({ ...prev, quantidade: undefined }));
                }
              }}
              error={itemErrors.quantidade}
            />

            <TextField
              label="Preço unitário (R$)"
              type="number"
              step="0.01"
              min="0"
              value={itemForm.preco}
              onChange={(e) => {
                setItemForm((prev) => ({
                  ...prev,
                  preco: e.target.value as unknown as number,
                }));
                if (itemErrors.preco) {
                  setItemErrors((prev) => ({ ...prev, preco: undefined }));
                }
              }}
              error={itemErrors.preco}
            />
          </div>

          <div className="space-y-2.5 border-t border-gray-100 pt-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Select
                  label="Quem comprou o item? (pode adicionar mais)"
                  placeholder="Selecione uma pessoa"
                  options={compradoresDisponiveisOptions}
                  value={selectCompradorId}
                  onChange={(e) => setSelectCompradorId(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddCompradorNoItem}
                disabled={!selectCompradorId}
              >
                + Adicionar comprador
              </Button>
            </div>

            {itemForm.compradoPorIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {itemForm.compradoPorIds.map((pid) => (
                  <span
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800"
                  >
                    <span>{getPessoaNomeById(pid)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCompradorNoItem(pid)}
                      className="leading-none font-bold text-emerald-700 hover:text-red-600"
                      aria-label={`Remover ${getPessoaNomeById(pid)} dos compradores`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-gray-100 pt-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <Select
                  label="Quem divide este item? (se vazio, usa o grupo da aba)"
                  placeholder="Selecione quem consumiu / vai dividir"
                  options={participantesDisponiveisOptions}
                  value={selectParticipanteId}
                  onChange={(e) => setSelectParticipanteId(e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddParticipanteNoItem}
                disabled={!selectParticipanteId}
              >
                + Incluir na divisão
              </Button>
            </div>

            {itemForm.divididoPorIds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {itemForm.divididoPorIds.map((pid) => (
                  <span
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-800"
                  >
                    <span>{getPessoaNomeById(pid)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveParticipanteNoItem(pid)}
                      className="leading-none font-bold text-indigo-600 hover:text-red-600"
                      aria-label={`Remover ${getPessoaNomeById(pid)} da divisão`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-gray-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-900">
                Divisão por quantidade (opcional)
              </span>
              <span className="text-xs text-gray-500">
                Restante não fatiado: <strong>{restanteModal}</strong> un.
              </span>
            </div>

            <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-3">
              <TextField
                label="Qtd. da fatia"
                type="number"
                step="any"
                min="0"
                value={novaFatiaQtd}
                onChange={(e) =>
                  setNovaFatiaQtd(e.target.value as unknown as number)
                }
              />

              <Select
                label="Pessoa da fatia"
                placeholder="Escolha pessoa"
                options={fatiaPessoasOptions}
                value={novaFatiaPessoaId}
                onChange={(e) => setNovaFatiaPessoaId(e.target.value)}
              />

              <Button
                type="button"
                variant="secondary"
                onClick={handleAddPessoaNaNovaFatia}
                disabled={!novaFatiaPessoaId}
              >
                + Pessoa na fatia
              </Button>
            </div>

            {novaFatiaPessoaIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {novaFatiaPessoaIds.map((pid) => (
                  <span
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-800"
                  >
                    <span>{getPessoaNomeById(pid)}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePessoaDaNovaFatia(pid)}
                      className="leading-none font-bold text-gray-600 hover:text-red-600"
                    >
                      ×
                    </button>
                  </span>
                ))}
                <Button type="button" size="sm" onClick={handleAddFatiaNoItem}>
                  Salvar fatia ({novaFatiaQtd} un.)
                </Button>
              </div>
            )}

            {itemForm.divisoes.length > 0 && (
              <div className="space-y-1.5">
                {itemForm.divisoes.map((fatia, index) => (
                  <div
                    key={fatia.id ?? index}
                    className="flex items-center justify-between rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <strong>{fatia.quantidade}</strong> un. divididas entre{" "}
                      <strong>{fatia.pessoaIds.length}</strong>{" "}
                      {fatia.pessoaIds.length === 1 ? "pessoa" : "pessoas"} (
                      {fatia.pessoaIds.map(getPessoaNomeById).join(", ")})
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveFatiaNoItem(index)}
                      className="ml-2 font-medium text-red-600 hover:text-red-800"
                    >
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </Modal>
    </main>
  );
}
