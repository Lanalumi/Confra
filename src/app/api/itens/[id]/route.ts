import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateItemSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  quantidade: z.coerce.number().positive().optional(),
  preco: z.coerce.number().min(0).optional(),
  status: z.enum(["COMPRAR", "COMPRADO", "BUSCANDO", "NO_CARRINHO"]).optional(),
  categoria: z.enum(["MERCADO", "ESPETO", "ETC"]).optional(),
  buscadoPorId: z.string().uuid().optional().nullable(),
  compradoPorId: z.string().uuid().optional().nullable(),
  divididoPorIds: z.array(z.string().uuid()).optional(),
});

function serializeItem(item: any) {
  return {
    ...item,
    preco: Number(item.preco),
    divididoPorIds: item.divididoPor?.map((p: { id: string }) => p.id) ?? [],
  };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { divididoPorIds, buscadoPorId, compradoPorId, ...rest } =
      parsed.data;

    const itemAtualizado = await prisma.item.update({
      where: { id },
      data: {
        ...rest,
        ...(rest.status !== undefined
          ? {
              buscadoPorId:
                rest.status === "BUSCANDO" ? (buscadoPorId ?? null) : null,
            }
          : buscadoPorId !== undefined
            ? { buscadoPorId }
            : {}),
        ...(compradoPorId !== undefined ? { compradoPorId } : {}),
        ...(divididoPorIds !== undefined
          ? {
              divididoPor: {
                set: divididoPorIds.map((pessoaId) => ({ id: pessoaId })),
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
    await prisma.item.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao excluir item:", error);
    return NextResponse.json(
      { error: "Erro ao excluir item." },
      { status: 500 },
    );
  }
}
