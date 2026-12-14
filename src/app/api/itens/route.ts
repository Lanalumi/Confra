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

const createItemSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe o nome do item."),
    quantidade: z.coerce
      .number()
      .positive("A quantidade deve ser maior que zero."),
    preco: z.coerce.number().min(0, "O preço não pode ser negativo."),
    status: z
      .enum(["COMPRAR", "COMPRADO", "BUSCANDO", "NO_CARRINHO"])
      .default("COMPRAR"),
    categoria: z.enum(["MERCADO", "ESPETO", "ETC"]).default("MERCADO"),
    buscadoPorId: z.string().min(1).optional().nullable(),
    compradoPorIds: z.array(z.string().min(1)).optional(),
    divididoPorIds: z.array(z.string().min(1)).optional(),
    divisoes: z.array(divisaoFatiaSchema).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === "BUSCANDO" && !data.buscadoPorId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["buscadoPorId"],
        message: "Selecione quem está buscando o item.",
      });
    }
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

export async function GET() {
  try {
    const itens = await prisma.item.findMany({
      include: {
        buscadoPor: { select: { id: true, nome: true } },
        compradoPor: { select: { id: true, nome: true } },
        divididoPor: { select: { id: true, nome: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(itens.map(serializeItem));
  } catch (error) {
    console.error("Erro ao listar itens:", error);
    return NextResponse.json(
      { error: "Erro ao listar itens." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { divididoPorIds, compradoPorIds, buscadoPorId, divisoes, ...rest } =
      parsed.data;

    const dataCreate: any = {
      ...rest,
      buscadoPorId: rest.status === "BUSCANDO" ? (buscadoPorId ?? null) : null,
      divisoes: divisoes ?? [],
    };

    if (compradoPorIds && compradoPorIds.length > 0) {
      dataCreate.compradoPor = {
        connect: compradoPorIds.map((id) => ({ id })),
      };
    }

    if (divididoPorIds && divididoPorIds.length > 0) {
      dataCreate.divididoPor = {
        connect: divididoPorIds.map((id) => ({ id })),
      };
    }

    const novoItem = await prisma.item.create({
      data: dataCreate,
      include: {
        buscadoPor: { select: { id: true, nome: true } },
        compradoPor: { select: { id: true, nome: true } },
        divididoPor: { select: { id: true, nome: true } },
      },
    });

    return NextResponse.json(serializeItem(novoItem), { status: 201 });
  } catch (error) {
    console.error("Erro ao criar item:", error);
    return NextResponse.json({ error: "Erro ao criar item." }, { status: 500 });
  }
}
