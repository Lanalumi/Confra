import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createItemSchema = z
  .object({
    nome: z.string().trim().min(1),
    quantidade: z.coerce.number().positive(),
    preco: z.coerce.number().min(0),
    status: z
      .enum(["COMPRAR", "COMPRADO", "BUSCANDO", "NO_CARRINHO"])
      .default("COMPRAR"),
    categoria: z.enum(["MERCADO", "ESPETO", "ETC"]).default("MERCADO"),
    buscadoPorId: z.string().uuid().optional().nullable(),
    compradoPorId: z.string().uuid().optional().nullable(),
    divididoPorIds: z.array(z.string().uuid()).optional(),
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

function serializeItem(item: any) {
  return {
    ...item,
    preco: Number(item.preco),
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

    const { divididoPorIds, buscadoPorId, compradoPorId, ...rest } =
      parsed.data;

    const novoItem = await prisma.item.create({
      data: {
        ...rest,
        buscadoPorId:
          rest.status === "BUSCANDO" ? (buscadoPorId ?? null) : null,
        compradoPorId: compradoPorId ?? null,
        ...(divididoPorIds && divididoPorIds.length > 0
          ? {
              divididoPor: {
                connect: divididoPorIds.map((id) => ({ id })),
              },
            }
          : {}),
      },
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
