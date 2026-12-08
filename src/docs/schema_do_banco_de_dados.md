generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum StatusItem {
  COMPRAR
  COMPRADO
  BUSCANDO
  NO_CARRINHO
}

enum DiaEvento {
  SEXTA
  SABADO
  DOMINGO
}

model Item {
  id           String     @id @default(uuid())
  nome         String
  quantidade   Float
  preco        Decimal    @db.Decimal(10, 2)
  status       StatusItem @default(COMPRAR)
  
  // Relacionamento opcional para identificar quem está buscando o item
  buscadoPorId String?
  buscadoPor   Pessoa?    @relation("ItensBuscados", fields: [buscadoPorId], references: [id], onDelete: SetNull)

  refeicoes    Refeicao[]
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt

  @@map("itens")
}

model Pessoa {
  id             String    @id @default(uuid())
  nome           String
  diaChegada     DiaEvento
  horarioChegada String
  diaSaida       DiaEvento
  horarioSaida   String
  dormir         Boolean   @default(false)
  valorPago      Decimal   @default(0) @db.Decimal(10, 2)
  valorAPagar    Decimal   @default(0) @db.Decimal(10, 2)
  
  carros         Carro[]   @relation("PassageirosCarro")
  itensBuscando  Item[]    @relation("ItensBuscados")
  
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  @@map("pessoas")
}

model Carro {
  id          String    @id @default(uuid())
  motorista   String
  vagas       Int
  saidaDia    DiaEvento
  saidaHora   String
  passageiros Pessoa[]  @relation("PassageirosCarro")
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  @@map("carros")
}

model Refeicao {
  id                String    @id @default(uuid())
  nome              String
  dia               DiaEvento
  quantidadePessoas Int
  itens             Item[]
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt

  @@map("refeicoes")
}