# Documentação de Fluxo de Telas e Arquitetura de UI

Este documento descreve a estrutura de navegação, componentes de interface e regras de interação (foco em experiência *Single-Page* com uso intensivo de **Modais** para evitar recarregamentos e redirecionamentos desnecessários) do aplicativo web.

## Visão Geral do Fluxo de Navegação

```
[ 1. Home (Hub Central) ]
   ├──► [ 2. Página de Cardápio ] ──► (Modais: Criar / Editar / Excluir Refeição)
   ├──► [ 3. Itens / Ingredientes ] ──► (Modais: Criar / Editar / Excluir Item)
   ├──► [ 4. Página de Estadia ] ──► (Modais: Adicionar / Editar / Excluir Pessoa)
   ├──► [ 5. Página de Caronas ] ──► (Modal: Detalhes/Edição do Card + Lista Interna de Pessoas)
   ├──► [ 6. Página de Mercado ] ──► (Modal: Detalhes / Compra do Item)
   └──► [ 7. Página Financeira ] ──► (Tabs: Estadia / Mercado / Itens Comprados)

```

## Detalhamento das Telas

### 1. Home (Tela Inicial)

Ponto de entrada do sistema, funcionando como um painel de acesso rápido (*Dashboard* de navegação).

* **Elementos de Interface:**

  * 6 Cards ou Botões de navegação principal:

    1. **Cardápio** (`/cardapio`)

    2. **Estadia** (`/estadia`)

    3. **Caronas** (`/caronas`)

    4. **Mercado** (`/mercado`)

    5. **Ingredientes / Itens** (`/itens`)

    6. **Financeiro** (`/financeiro`)

### 2. Página do Cardápio

Gerenciamento das refeições planejadas para o fim de semana.

* **Navegação Interna:**

  * **Menu Tab (Abas):** Alternância dinâmica entre **Sexta**, **Sábado** e **Domingo** sem mudar de página.

* **Conteúdo da Aba:**

  * Botão de ação primária: `+ Adicionar Refeição`.

  * **Lista de Cards:** Exibe as refeições cadastradas para o dia selecionado, mostrando `nome`, `quantidade_de_pessoas` e resumo dos ingredientes (`item`).

* **Interações e Modais (Sem Redirecionamento):**

  * **Modal de Criação (`+ Adicionar Refeição`):** Permite definir o `nome`, a `quantidade_de_pessoas` e selecionar os **Ingredientes/Itens** que compõem a refeição.

  * **Modal de Edição/Exclusão (Clique no Card):** Abre os dados da refeição selecionada (`id`) permitindo alterar informações, editar a lista de itens ou **Excluir** a refeição.

### 3. Página de Itens / Ingredientes

Catálogo base de insumos que alimenta o Cardápio e a Lista de Mercado.

* **Conteúdo da Página:**

  * Botão de ação primária: `+ Novo Item / Ingrediente`.

  * **Lista de Cards:** Exibe os itens cadastrados (`nome`, `quantidade`, `preço`, `status`). Caso o status seja **`buscando`**, o card exibe também o nome da pessoa responsável (`buscadoPor`).

* **Interações e Modais (Sem Redirecionamento):**

  * **Modal de Criação (`+ Novo Item`):** Formulário para cadastrar um novo item. Se o status selecionado for **`buscando`**, exibe um seletor obrigatório para escolher qual `Pessoa` está buscando.

  * **Modal de Edição/Exclusão (Clique no Card):** Qualquer card é clicável e abre um modal com os dados do item para editar atributos (incluindo o status: `Comprar`, `Comprado`, `buscando`, `no carrinho` e o responsável pela busca) ou **Excluir** o registro.

### 4. Página de Estadia

Controle de presença e hospedagem das pessoas durante o evento.

* **Navegação Interna:**

  * **Menu Tab (Abas):** Alternância dinâmica entre **Sexta**, **Sábado** e **Domingo** sem mudança de rota.

* **Regra de Exibição por Intervalo:**

  * A exibição dos cards em cada aba é determinada pelo intervalo entre `dia_da_chegada` e `dia_da_saida`.

  * Se o intervalo for maior que 1 dia, a pessoa aparece em todos os dias compreendidos no período (ex: chegada na **Sexta** e saída no **Domingo** exibe o card da pessoa nas abas de **Sexta**, **Sábado** e **Domingo**).

* **Conteúdo da Aba:**

  * Botão de ação primária: `+ Adicionar Pessoa`.

  * **Lista de Cards:** Exibe os participantes presentes naquele dia (Nome, horários de chegada/saída, indicador se vai `dormir`, status financeiro).

* **Interações e Modais (Sem Redirecionamento):**

  * **Modal de Criação (`+ Adicionar Pessoa`):** Permite cadastrar uma nova pessoa informando dias/horários de chegada e saída, se vai dormir e valores financeiros.

  * **Modal de Edição/Exclusão (Clique no Card):** Abre um modal para editar os dados da pessoa ou **Excluir** o registro.

### 5. Página de Caronas

Organização logística de transporte e ocupação dos veículos.

* **Navegação Interna:**

  * **Menu Tab (Abas):** Alternância dinâmica entre **Sexta**, **Sábado** e **Domingo** (filtrados por `saida_em_dia`) sem mudança de rota.

* **Conteúdo da Aba:**

  * Botão de ação primária: `+ Adicionar Carro/Carona`.

  * **Lista de Cards:** Exibe os cards dos veículos/motoristas cadastrados para aquele dia (`motorista`, `saida_em_hora`, quantidade de `vagas` sobrando e resumo de `passageiros`).

* **Interações e Modais (Sem Redirecionamento):**

  * **Ações no Card Principal:** Possibilidade de **Adicionar**, **Editar** ou **Excluir** o card via modal.

  * **Modal de Gerenciamento (Clique no Card):** Abre um modal contendo os dados do carro (para edição/exclusão) e a **Lista Interna de Cards de Pessoas (`passageiros`)**, permitindo adicionar, editar ou remover passageiros diretamente dentro do modal (atualizando o saldo de `vagas`).

### 6. Página de Mercado

Lista operacional focada nas compras necessárias.

* **Conteúdo da Página:**

  * **Lista de Cards:** Exibe os itens/ingredientes filtrados ou organizados por status de compra (`Comprar`, `buscando`, `no carrinho`, `Comprado`), destacando `nome`, `quantidade` e `preço`. Quando o status for **`buscando`**, exibe o nome da pessoa responsável (`buscadoPor`).

* **Interações e Modais (Sem Redirecionamento):**

  * **Modal do Item de Mercado (Clique no Card):** Abre o modal correspondente ao item para atualizar rapidamente o `status` (ex: mover de `Comprar` para `buscando` selecionando a pessoa responsável, `no carrinho` ou `Comprado`), ajustar `quantidade` ou atualizar o `preço` real pago.

### 7. Página Financeiro

Painel de consolidação de valores internos do evento (sem contabilizar despesas externas).

* **Navegação Interna:**

  * **Menu Tab (Abas):** Alternância sem recarregar a página entre as visões de cálculo do sistema:

    1. **Estadia:** Consolidação dos valores das pessoas (`valor_pago` vs. `valor_a_pagar`, total arrecadado e saldo pendente).

    2. **Mercado:** Cálculo total estimado dos itens listados para compra (soma de `preço` $\times$ `quantidade` dos itens planejados).

    3. **Itens Comprados:** Cálculo real do que já foi efetivado (soma exclusivamente dos itens com `status === 'Comprado'`).

## Diretrizes Técnicas de UI/UX (Padrão Global)

1. **Padrão de Ação via Modal:** Nenhuma ação de *CRUD* redireciona o usuário para uma nova URL.

2. **Gerenciamento Aninhado em Modais:** Nas telas de **Cardápio** (array `item` dentro de `Refeição`) e **Caronas** (array `passageiros` dentro de `Carro`), o modal permite manipular as sub-listas sem fechar o modal principal.

3. **Consistência Temporal:** Todas as telas com divisão diária utilizam exatamente as mesmas 3 abas: **Sexta**, **Sábado** e **Domingo**.