-- CreateEnum
CREATE TYPE "CategoriaItem" AS ENUM ('MERCADO', 'ESPETO', 'ETC');

-- AlterTable
ALTER TABLE "itens" ADD COLUMN     "categoria" "CategoriaItem" NOT NULL DEFAULT 'MERCADO';

-- CreateTable
CREATE TABLE "_DivisaoItemPessoa" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DivisaoItemPessoa_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "_DivisaoItemPessoa_B_index" ON "_DivisaoItemPessoa"("B");

-- AddForeignKey
ALTER TABLE "_DivisaoItemPessoa" ADD CONSTRAINT "_DivisaoItemPessoa_A_fkey" FOREIGN KEY ("A") REFERENCES "itens"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DivisaoItemPessoa" ADD CONSTRAINT "_DivisaoItemPessoa_B_fkey" FOREIGN KEY ("B") REFERENCES "pessoas"("id") ON DELETE CASCADE ON UPDATE CASCADE;
