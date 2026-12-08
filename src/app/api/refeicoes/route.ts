import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const refeicaoSchema = z.object({
  nome: z.string().trim().min(1),
  dia: z.enum(["SEXTA", "SABADO", "DOMINGO"]),
  quantidadePessoas: z.coerce.number().int().min(1),
  itemIds: z.array(z.string().uuid()).default([]),
});

function serializeRefeicao(refeicao: any) {
  return {
    ...refeicao,
    itens: refeicao.itens.map((item: any) => ({
      ...item,
      preco: Number(item.preco),
    })),
  };
}

export async function GET() {
  try {
    const refeicoes = await prisma.refeicao.findMany({
      include: { itens: true },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(refeicoes.map(serializeRefeicao));
  } catch (error) {
    console.error("Erro ao listar refeições:", error);
    return NextResponse.json(
      { error: "Erro ao listar refeições." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = refeicaoSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { itemIds, ...rest } = parsed.data;

    const novaRefeicao = await prisma.refeicao.create({
      data: {
        ...rest,
        itens: {
          connect: itemIds.map((id) => ({ id })),
        },
      },
      include: { itens: true },
    });

    return NextResponse.json(serializeRefeicao(novaRefeicao), { status: 201 });
  } catch (error) {
    console.error("Erro ao criar refeição:", error);
    return NextResponse.json(
      { error: "Erro ao criar refeição." },
      { status: 500 },
    );
  }
}
