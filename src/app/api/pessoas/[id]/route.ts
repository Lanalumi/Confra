import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const DIAS_ORDEM = ["SEXTA", "SABADO", "DOMINGO"] as const;

const updatePessoaSchema = z.object({
  nome: z.string().trim().min(1).optional(),
  diaChegada: z.enum(DIAS_ORDEM).optional(),
  horarioChegada: z.string().trim().min(1).optional(),
  diaSaida: z.enum(DIAS_ORDEM).optional(),
  horarioSaida: z.string().trim().min(1).optional(),
  dormir: z.boolean().optional(),
  valorPago: z.coerce.number().min(0).optional(),
  valorAPagar: z.coerce.number().min(0).optional(),
});

function serializePessoa(pessoa: any) {
  return {
    ...pessoa,
    valorPago: Number(pessoa.valorPago),
    valorAPagar: Number(pessoa.valorAPagar),
  };
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = updatePessoaSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const pessoaAtualizada = await prisma.pessoa.update({
      where: { id },
      data: parsed.data,
    });

    return NextResponse.json(serializePessoa(pessoaAtualizada));
  } catch (error) {
    console.error("Erro ao atualizar pessoa:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar pessoa." },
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
    await prisma.pessoa.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Erro ao excluir pessoa:", error);
    return NextResponse.json(
      { error: "Erro ao excluir pessoa." },
      { status: 500 },
    );
  }
}
