import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const updateCarroSchema = z.object({
  motorista: z.string().trim().min(1).optional(),
  vagas: z.coerce.number().int().min(0).optional(),
  saidaDia: z.enum(["SEXTA", "SABADO", "DOMINGO"]).optional(),
  saidaHora: z.string().trim().min(1).optional(),
  passageiroIds: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updateCarroSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { passageiroIds, ...rest } = parsed.data;

    const carroAtualizado = await prisma.carro.update({
      where: { id },
      data: {
        ...rest,
        ...(passageiroIds !== undefined
          ? {
              passageiros: {
                set: passageiroIds.map((pessoaId) => ({ id: pessoaId })),
              },
            }
          : {}),
      },
      include: {
        passageiros: { select: { id: true, nome: true } },
      },
    });

    return NextResponse.json(carroAtualizado);
  } catch (error) {
    console.error("Erro ao atualizar carro:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar carro." },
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
    await prisma.carro.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao excluir carro:", error);
    return NextResponse.json(
      { error: "Erro ao excluir carro." },
      { status: 500 },
    );
  }
}
