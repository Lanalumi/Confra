# Molde de Banco de Dados

Abaixo está a representação estruturada das entidades, seus respectivos identificadores (`id`) e regras de relacionamento definidas para o sistema.

## 1. Item / Ingrediente

* **`id`**: String / UUID / Number (Identificador único)

* **`nome`**: String

* **`quantidade`**: Number / String

* **`preço`**: Number (Decimal/Float)

* **`status`**: Enum (`Comprar`, `Comprado`, `buscando`, `no carrinho`)

* **`buscadoPor`**: Referência opcional a `Pessoa` (`buscadoPorId` - obrigatório quando o status for `buscando`)

## 2. Pessoa

* **`id`**: String / UUID / Number (Identificador único)

* **`nome`**: String

* **`horario_de_chegada`**: Time / String

* **`horario_de_saida`**: Time / String

* **`valor_pago`**: Number (Decimal/Float)

* **`valor_a_pagar`**: Number (Decimal/Float)

* **`dia_da_chegada`**: Enum (`Sexta`, `Sábado`, `Domingo`)

* **`dia_da_saida`**: Enum (`Sexta`, `Sábado`, `Domingo`)

* **`dormir`**: Boolean

## 3. Carro

* **`id`**: String / UUID / Number (Identificador único)

* **`motorista`**: String (ou referência a `Pessoa`)

* **`passageiros`**: Array de `Pessoa`

* **`vagas`**: Number (Quantidade total de assentos sobrando)

* **`saida_em_dia`**: Enum (`Sexta`, `Sábado`, `Domingo`)

* **`saida_em_hora`**: Time / String

## 4. Refeição

* **`id`**: String / UUID / Number (Identificador único)

* **`nome`**: String

* **`dia`**: Enum (`Sexta`, `Sábado`, `Domingo`)

* **`item`**: Array de `Item / Ingrediente`

* **`quantidade_de_pessoas`**: Number

# Regras de Negócio Aplicadas ao Banco

1. **Lógica de Intervalo na Estadia (Sexta, Sábado e Domingo):**

   * A presença da `Pessoa` nas abas é calculada de forma contínua entre `dia_da_chegada` e `dia_da_saida`.

   * *Exemplo:* Se `dia_da_chegada` = **Sexta** e `dia_da_saida` = **Domingo**, o intervalo abrange os 3 dias, fazendo com que o card da pessoa seja exibido automaticamente nas abas de **Sexta**, **Sábado** e **Domingo**.

2. **Rastreamento de Compra (`buscando`):**

   * Sempre que um `Item` estiver com o `status` igual a **`buscando`**, o campo `buscadoPor` deve vincular a `Pessoa` responsável pela busca, permitindo exibir o nome dela no card correspondente.

3. **Escopo do Cálculo Financeiro:**

   * O módulo financeiro utiliza exclusivamente os dados já existentes nas entidades acima (valores de estadia das pessoas, valores previstos de mercado e soma dos itens com status `Comprado`). Custos externos não são armazenados nem contabilizados.