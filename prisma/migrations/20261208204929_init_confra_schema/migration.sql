-- CreateEnum
CREATE TYPE "StatusItem" AS ENUM ('COMPRAR', 'COMPRADO', 'BUSCANDO', 'NO_CARRINHO');

-- CreateEnum
CREATE TYPE "DiaEvento" AS ENUM ('SEXTA', 'SABADO', 'DOMINGO');

-- CreateTable
CREATE TABLE "itens" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "preco" DECIMAL(10,2) NOT NULL,
    "status" "StatusItem" NOT NULL DEFAULT 'COMPRAR',
    "buscadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "itens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pessoas" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "diaChegada" "DiaEvento" NOT NULL,
    "horarioChegada" TEXT NOT NULL,
    "diaSaida" "DiaEvento" NOT NULL,
    "horarioSaida" TEXT NOT NULL,
    "dormir" BOOLEAN NOT NULL DEFAULT false,
    "valorPago" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "valorAPagar" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pessoas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "carros" (
    "id" TEXT NOT NULL,
    "motorista" TEXT NOT NULL,
    "vagas" INTEGER NOT NULL,
    "saidaDia" "DiaEvento" NOT NULL,
    "saidaHora" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "carros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refeicoes" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "dia" "DiaEvento" NOT NULL,
    "quantidadePessoas" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refeicoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ItemToRefeicao" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_ItemToRefeicao_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_PassageirosCarro" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_PassageirosCarro_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_ItemToRefeicao_B_index" ON "_ItemToRefeicao"("B");

-- CreateIndex
CREATE INDEX "_PassageirosCarro_B_index" ON "_PassageirosCarro"("B");

-- AddForeignKey
ALTER TABLE "itens" ADD CONSTRAINT "itens_buscadoPorId_fkey" FOREIGN KEY ("buscadoPorId") REFERENCES "pessoas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ItemToRefeicao" ADD CONSTRAINT "_ItemToRefeicao_A_fkey" FOREIGN KEY ("A") REFERENCES "itens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ItemToRefeicao" ADD CONSTRAINT "_ItemToRefeicao_B_fkey" FOREIGN KEY ("B") REFERENCES "refeicoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PassageirosCarro" ADD CONSTRAINT "_PassageirosCarro_A_fkey" FOREIGN KEY ("A") REFERENCES "carros"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_PassageirosCarro" ADD CONSTRAINT "_PassageirosCarro_B_fkey" FOREIGN KEY ("B") REFERENCES "pessoas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
