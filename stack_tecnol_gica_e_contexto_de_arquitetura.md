# Stack Tecnológica e Contexto de Arquitetura

Este documento define as tecnologias, ferramentas e padrões arquiteturais utilizados no desenvolvimento da aplicação web, conectando as regras de negócio e o fluxo de telas à estrutura técnica.

---

## 1. Visão Geral da Stack

| Camada | Tecnologia | Papel no Projeto |
| :--- | :--- | :--- |
| **Framework Fullstack** | **Next.js** (App Router) | Roteamento das páginas principais (`/cardapio`, `/estadia`, `/caronas`, `/mercado`, `/itens`, `/financeiro`), renderização híbrida e endpoints de API (`Route Handlers` / `Server Actions`). |
| **Biblioteca de UI** | **React** | Construção de componentes reativos, gerenciamento do estado local das abas (`Sexta`, `Sábado`, `Domingo`) e controle de abertura/fechamento dos modais sem redirecionamento. |
| **Estilização** | **Tailwind CSS** | Estilização utilitária responsiva para os cards, layouts em grid, menus em abas e sobreposições de modais. |
| **Estado Assíncrono & Cache** | **TanStack Query** (React Query) | Gerenciamento de requisições, cacheamento das listas (Refeições, Pessoas, Carros, Itens), invalidação automática após mutações (CRUD nos modais) e *Optimistic Updates* (ex: mudar status no Mercado). |
| **Validação de Dados** | **Zod** | Esquemas de validação compartilhados entre o frontend (formulários nos modais) e o backend (validação de payloads nas rotas da API), garantindo integridade dos Enums e tipos. |
| **Runtime Backend** | **Node.js** | Ambiente de execução do servidor Next.js, processamento de regras de negócio (cálculos financeiros e filtros de intervalo de dias) e comunicação com o banco. |
| **ORM** | **Prisma** | Modelagem declarativa do banco (`schema.prisma`), geração de migrations, tipagem estática automática e queries relacionais (ex: `Carro` com array de `Pessoa`, `Refeição` com `Item`). |
| **Banco de Dados** | **PostgreSQL** | Banco de dados relacional para persistência segura das entidades (`Item`, `Pessoa`, `Carro`, `Refeição`), suporte nativo a Enums e integridade referencial. |
| **Feedback Visual** | **React-Toastify** | Notificações flutuantes (*toasts*) para feedback imediato após ações nos modais (ex: *"Refeição adicionada com sucesso"*, *"Status atualizado para Comprado"*, *"Erro de validação"*). |
| **Qualidade de Código** | **ESLint** | Análise estática para identificação de erros, boas práticas de React/Next.js e padronização de regras de hooks (incluindo regras do TanStack Query). |
| **Formatação** | **Prettier** | Formatação automática e consistente do código (incluindo ordenação de classes do Tailwind CSS via plugin, se desejado). |

---

## 2. Aplicação da Stack no Fluxo do Sistema

### A. Navegação por Abas e Modais (React + Tailwind CSS + TanStack Query)
* **Abas sem Recarregamento:** Nas telas de **Cardápio**, **Estadia**, **Caronas** e **Financeiro**, a troca entre `Sexta`, `Sábado` e `Domingo` (ou categorias financeiras) é controlada por estado local no React (`useState`), filtrando os dados já em cache no **TanStack Query** sem disparar novas requisições desnecessárias ou alterar a URL.
* **Modais e Mutações:** Todas as ações de Criar, Editar e Excluir abrem modais estilizados com **Tailwind CSS**. Ao submeter um formulário dentro do modal, uma `useMutation` do **TanStack Query** envia os dados ao backend, invalida a query correspondente (`queryClient.invalidateQueries`) para atualizar os cards na tela instantaneamente e dispara um alerta via **React-Toastify**.
* **Gerenciamento Aninhado:** Nos modais de **Caronas** (lista de `passageiros`) e **Cardápio** (lista de `item`), o estado interno do modal manipula os arrays relacionados antes ou durante a mutação no banco.

### B. Contratos e Validação (Zod)
Os esquemas do **Zod** funcionam como a "fonte única da verdade" para tipagem (`z.infer`) e validação:
* Validação dos Enums fixos: `DiaSemana` (`Sexta`, `Sábado`, `Domingo`) e `StatusItem` (`Comprar`, `Comprado`, `buscando`, `no carrinho`).
* Garantia de tipos numéricos positivos para `preço`, `quantidade`, `vagas`, `valor_pago`, `valor_a_pagar` e `quantidade_de_pessoas`.

### C. Persistência e Relacionamentos (Prisma + PostgreSQL)
O **Prisma** traduz o molde de banco de dados diretamente para tabelas no **PostgreSQL**:
* **`Item`**: Tabela independente com `id`, `nome`, `quantidade`, `preco` e `status`.
* **`Pessoa`**: Tabela com campos de chegada/saída (`dia_da_chegada`, `horario_de_chegada`, `dia_da_saida`, `horario_de_saida`), booleano `dormir` e valores financeiros.
* **`Carro`**: Relacionamento `1:N` ou `N:N` com `Pessoa` para compor o array de `passageiros`, além do controle numérico de `vagas` disponíveis.
* **`Refeicao`**: Relacionamento `N:N` (ou tabela pivô) com `Item` para associar múltiplos ingredientes a uma mesma refeição em um `dia` específico.

### D. Regras de Negócio no Backend/Frontend (Node.js + TypeScript)
* **Filtro de Intervalo na Estadia:** Função utilitária que converte os dias (`Sexta = 1`, `Sábado = 2`, `Domingo = 3`) para exibir o card da `Pessoa` em todas as abas compreendidas entre `dia_da_chegada` e `dia_da_saida`.
* **Consolidação Financeira:** Cálculos derivados executados sobre os dados retornados do PostgreSQL:
  * *Aba Estadia:* Somatório de `valor_pago` e `valor_a_pagar` de todos os registros de `Pessoa`.
  * *Aba Mercado:* Somatório de `preco * quantidade` dos itens listados.
  * *Aba Itens Comprados:* Somatório filtrado exclusivamente onde `status === 'Comprado'`.

---

## 3. Padrões de Desenvolvimento e Qualidade

* **ESLint + Prettier:** Configurados na raiz do projeto para rodar antes de commits ou no editor, garantindo que componentes React, hooks do TanStack Query, schemas Zod e consultas Prisma sigam a mesma indentação, regras de importação e tipagem estrita.
* **Estrutura Sugerida de Pastas (Next.js App Router):**
  ```text
  src/
  ├── app/                  # Rotas das páginas (/cardapio, /estadia, /caronas, /mercado, /itens, /financeiro) e /api
  ├── components/           # Componentes reutilizáveis (Modais, Cards, Tabs, Layout)
  ├── hooks/                # Custom hooks com TanStack Query (useRefeicoes, usePessoas, useCarros, useItens)
  ├── lib/                  # Instância do Prisma Client, configurações do QueryClient e helpers de cálculo
  ├── schemas/              # Esquemas de validação Zod compartilhados
  └── types/                # Tipagens auxiliares inferidas do Prisma e Zod
  ```