import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createPagamentoSchema = z
  .object({
    deId: z.string().min(1, "Selecione quem realizou o pagamento."),
    paraId: z.string().min(1, "Selecione quem recebeu o pagamento."),
    valor: z.coerce.number().positive("O valor deve ser maior que zero."),
    categoria: z.enum(["MERCADO", "ESPETO", "ETC"]).default("MERCADO"),
    descricao: z.string().trim().optional().nullable(),
  })
  .refine((data) => data.deId !== data.paraId, {
    path: ["paraId"],
    message: "Quem pagou e quem recebeu devem ser pessoas diferentes.",
  });

function serializePagamento(pag: any) {
  return {
    ...pag,
    valor: Number(pag.valor),
  };
}

export async function GET() {
  try {
    const pagamentos = await prisma.pagamento.findMany({
      include: {
        de: { select: { id: true, nome: true } },
        para: { select: { id: true, nome: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(pagamentos.map(serializePagamento));
  } catch (error) {
    console.error("Erro ao listar pagamentos:", error);
    return NextResponse.json(
      { error: "Erro ao listar pagamentos." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createPagamentoSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos.", issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const novo = await prisma.pagamento.create({
      data: {
        deId: parsed.data.deId,
        paraId: parsed.data.paraId,
        valor: parsed.data.valor,
        categoria: parsed.data.categoria,
        descricao: parsed.data.descricao || null,
      },
      include: {
        de: { select: { id: true, nome: true } },
        para: { select: { id: true, nome: true } },
      },
    });

    return NextResponse.json(serializePagamento(novo), { status: 201 });
  } catch (error) {
    console.error("Erro ao registrar pagamento:", error);
    return NextResponse.json(
      { error: "Erro ao registrar pagamento." },
      { status: 500 },
    );
  }
}
