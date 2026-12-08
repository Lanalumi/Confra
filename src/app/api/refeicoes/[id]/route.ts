import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateRefeicaoSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  dia: z.enum(["SEXTA", "SABADO", "DOMINGO"]).optional(),
  quantidadePessoas: z.coerce.number().int().min(1).optional(),
  itemIds: z.array(z.string().uuid()).optional(),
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateRefeicaoSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { itemIds, ...rest } = parsed.data;

    const refeicaoAtualizada = await prisma.refeicao.update({
      where: { id },
      data: {
        ...rest,
        ...(itemIds !== undefined
          ? {
              itens: {
                set: itemIds.map((itemId) => ({ id: itemId })),
              },
            }
          : {}),
      },
      include: { itens: true },
    });

    return NextResponse.json(serializeRefeicao(refeicaoAtualizada));
  } catch (error) {
    console.error("Erro ao atualizar refeição:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar refeição." },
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
    await prisma.refeicao.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao excluir refeição:", error);
    return NextResponse.json(
      { error: "Erro ao excluir refeição." },
      { status: 500 },
    );
  }
}
