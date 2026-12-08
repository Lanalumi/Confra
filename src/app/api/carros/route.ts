import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const carroSchema = z.object({
  motorista: z.string().trim().min(1),
  vagas: z.coerce.number().int().min(0),
  saidaDia: z.enum(["SEXTA", "SABADO", "DOMINGO"]),
  saidaHora: z.string().trim().min(1),
  passageiroIds: z.array(z.string().uuid()).default([]),
});

export async function GET() {
  try {
    const carros = await prisma.carro.findMany({
      include: {
        passageiros: { select: { id: true, nome: true } },
      },
      orderBy: { saidaHora: "asc" },
    });

    return NextResponse.json(carros);
  } catch (error) {
    console.error("Erro ao listar carros:", error);
    return NextResponse.json(
      { error: "Erro ao listar carros." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = carroSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const { passageiroIds, ...rest } = parsed.data;

    const novoCarro = await prisma.carro.create({
      data: {
        ...rest,
        passageiros: {
          connect: passageiroIds.map((id) => ({ id })),
        },
      },
      include: {
        passageiros: { select: { id: true, nome: true } },
      },
    });

    return NextResponse.json(novoCarro, { status: 201 });
  } catch (error) {
    console.error("Erro ao criar carro:", error);
    return NextResponse.json(
      { error: "Erro ao criar carro." },
      { status: 500 },
    );
  }
}
