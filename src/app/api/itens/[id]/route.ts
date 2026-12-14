import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const divisaoFatiaSchema = z.object({
  id: z.string().optional(),
  quantidade: z.coerce
    .number()
    .positive("A quantidade da fatia deve ser maior que zero."),
  pessoaIds: z
    .array(z.string().min(1))
    .min(1, "Selecione ao menos uma pessoa na fatia."),
});

const updateItemSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  quantidade: z.coerce.number().positive().optional(),
  preco: z.coerce.number().min(0).optional(),
  status: z.enum(["COMPRAR", "COMPRADO", "BUSCANDO", "NO_CARRINHO"]).optional(),
  categoria: z.enum(["MERCADO", "ESPETO", "ETC"]).optional(),
  buscadoPorId: z.string().min(1).optional().nullable(),
  compradoPorIds: z.array(z.string().min(1)).optional(),
  divididoPorIds: z.array(z.string().min(1)).optional(),
  divisoes: z.array(divisaoFatiaSchema).optional(),
});

function normalizeDivisoes(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (f): f is { id?: string; quantidade: number; pessoaIds: string[] } =>
        Boolean(f) &&
        typeof f === "object" &&
        Number((f as { quantidade?: unknown }).quantidade) > 0 &&
        Array.isArray((f as { pessoaIds?: unknown }).pessoaIds),
    )
    .map((f, idx) => ({
      id: f.id ?? `fatia-${idx}`,
      quantidade: Number(f.quantidade),
      pessoaIds: f.pessoaIds.map(String),
    }));
}

function serializeItem(item: any) {
  return {
    ...item,
    preco: Number(item.preco),
    divisoes: normalizeDivisoes(item.divisoes),
    compradoPorIds: item.compradoPor?.map((p: { id: string }) => p.id) ?? [],
    divididoPorIds: item.divididoPor?.map((p: { id: string }) => p.id) ?? [],
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const item = await prisma.item.findUnique({
      where: { id },
      include: {
        buscadoPor: { select: { id: true, nome: true } },
        compradoPor: { select: { id: true, nome: true } },
        divididoPor: { select: { id: true, nome: true } },
      },
    });

    if (!item) {
      return NextResponse.json(
        { error: "Item não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json(serializeItem(item));
  } catch (error) {
    console.error("Erro ao buscar item:", error);
    return NextResponse.json(
      { error: "Erro ao buscar item." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const itemExistente = await prisma.item.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!itemExistente) {
      return NextResponse.json(
        { error: "Item não encontrado." },
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = updateItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { divididoPorIds, compradoPorIds, buscadoPorId, divisoes, ...rest } =
      parsed.data;
    const proximoStatus = rest.status ?? itemExistente.status;

    const dataUpdate: any = {
      ...rest,
    };

    if (rest.status !== undefined) {
      dataUpdate.buscadoPorId =
        proximoStatus === "BUSCANDO" ? (buscadoPorId ?? null) : null;
    } else if (buscadoPorId !== undefined) {
      dataUpdate.buscadoPorId =
        proximoStatus === "BUSCANDO" ? buscadoPorId : null;
    }

    if (divisoes !== undefined) {
      dataUpdate.divisoes = divisoes;
    }

    if (compradoPorIds !== undefined) {
      dataUpdate.compradoPor = {
        set: compradoPorIds.map((pessoaId) => ({ id: pessoaId })),
      };
    }

    if (divididoPorIds !== undefined) {
      dataUpdate.divididoPor = {
        set: divididoPorIds.map((pessoaId) => ({ id: pessoaId })),
      };
    }

    const itemAtualizado = await prisma.item.update({
      where: { id },
      data: dataUpdate,
      include: {
        buscadoPor: { select: { id: true, nome: true } },
        compradoPor: { select: { id: true, nome: true } },
        divididoPor: { select: { id: true, nome: true } },
      },
    });

    return NextResponse.json(serializeItem(itemAtualizado));
  } catch (error) {
    console.error("Erro ao atualizar item:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar item." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const itemExistente = await prisma.item.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!itemExistente) {
      return NextResponse.json(
        { error: "Item não encontrado." },
        { status: 404 },
      );
    }

    await prisma.item.delete({ where: { id } });

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error("Erro ao excluir item:", error);
    return NextResponse.json(
      { error: "Erro ao excluir item." },
      { status: 500 },
    );
  }
}
