# ControlEstoque

Sistema de estoque para portfólio de **Victor Gabriel Nunes**, desenvolvedor júnior. Organiza produtos, entradas, saídas e alertas em uma interface em português, com persistência no navegador.

**Tecnologias:** HTML, CSS, JavaScript modular e Vite. Sem framework de interface, backend, banco de dados ou biblioteca de gráficos.

## Executar

Requer Node.js **22.12+** e npm. Na pasta do projeto:

```bash
npm ci
npm run dev
```

Abra o endereço exibido no terminal. Outros comandos:

```bash
npm test
npm run build
npm run preview
```

O build fica em `dist/`. `preview` serve essa versão por HTTP; não abra o arquivo HTML diretamente com `file://`.

## Funcionalidades

- Cadastro, edição e exclusão confirmada de produtos.
- Nome, categoria livre, preço, saldo e estoque mínimo.
- Entradas e saídas com quantidade e motivo obrigatório.
- Bloqueio de saídas maiores que o saldo disponível.
- Busca por nome sem distinção de acentos, filtro por categoria e filtro de estoque baixo, combinados.
- Alertas com texto e cor quando o saldo é igual ou inferior ao mínimo; saldo zero tem indicação própria.
- Histórico com data, hora, nome do produto, tipo, variação, saldo após a ação e motivo.
- Indicadores de quantidade de produtos, unidades, valor em estoque e produtos que precisam de atenção.
- Exportação separada do catálogo e de todo o histórico em CSV.
- Dados fictícios iniciais e restauração com confirmação.
- No celular, os produtos aparecem como cartões com saldo e ações visíveis.

## Regras de negócio

Quantidades e mínimos são inteiros de 0 a 1.000.000. Uma movimentação deve ter quantidade maior que zero. Entradas não podem ultrapassar o limite de saldo; saídas não podem gerar saldo negativo. Preços aceitam vírgula ou ponto decimal, até duas casas e sem separador de milhar. São armazenados em centavos inteiros e podem variar de zero até R$ 1.000.000,00.

Editar a quantidade registra automaticamente um evento **Ajuste** com a diferença. Editar outros campos registra **Edição**. O cadastro inicial é **Cadastro**. Excluir um produto remove seu saldo dos indicadores e registra **Exclusão**; seus eventos antigos continuam disponíveis com o nome original e indicação de produto excluído.

As funções recebem o estado atual e retornam um novo estado. A interface só aplica a alteração depois que a gravação no navegador termina com sucesso. Se o armazenamento estiver cheio ou bloqueado, o usuário recebe uma mensagem e a ação não é aplicada.

### Indicadores

| Indicador | Cálculo |
| --- | --- |
| Produtos cadastrados | Número de produtos atuais |
| Unidades disponíveis | Soma das quantidades |
| Valor em estoque | Soma de `quantidade × preço atual em centavos` |
| Precisam de atenção | Produtos com `quantidade <= estoque mínimo` |

Os indicadores representam **todo o catálogo**, independentemente dos filtros da lista. O valor em estoque utiliza o preço atual cadastrado; não representa custo contábil, lucro ou faturamento.

## Persistência e histórico

A chave `vgn.control-estoque.v1` do `localStorage` contém:

```js
{
  version: 1,
  products: [
    { id, name, category, priceCents, quantity, minimum, createdAt, updatedAt }
  ],
  movements: [
    { id, productId, productName, category, type, delta, balance, reason, at }
  ]
}
```

IDs são UUIDs. Datas são armazenadas em ISO 8601 e exibidas no padrão brasileiro, no fuso do navegador. Cada evento preserva uma cópia do nome e da categoria do produto. Recarregar a página mantém saldos e histórico.

Os dados pertencem ao navegador, perfil e origem atuais. Limpar o armazenamento apaga o histórico. Outras abas recebem o evento `storage` e atualizam a tela, fechando formulários antigos; isso não transforma o localStorage em banco transacional. A aplicação foi projetada para uso individual, sem sincronização entre dispositivos nem edição simultânea garantida. Alterar a URL de hospedagem cria outro espaço de armazenamento.

Se dados inválidos forem encontrados, a tela avisa e mostra uma demonstração temporária. **Restaurar demonstração** substitui somente a chave desta aplicação após confirmação.

## Exportação CSV

Os arquivos usam **UTF-8 com BOM**, separador **ponto e vírgula**, campos entre aspas e preços com vírgula decimal, para facilitar a abertura em planilhas em português. Nomes e motivos que poderiam ser interpretados como fórmulas recebem prefixo de texto.

- `controlestoque-produtos.csv`: catálogo completo, inclusive produtos fora dos filtros.
- `controlestoque-movimentacoes.csv`: histórico completo, inclusive produtos excluídos e páginas não visíveis. Datas são exportadas em ISO para preservar o instante.

CSV é uma exportação para consulta. Não há importação ou restauração a partir desse arquivo.

## Organização

```text
src/
  domain.js    # Regras de produtos, movimentações, filtros e indicadores
  storage.js   # Validação do estado e acesso ao localStorage
  csv.js       # Serialização e proteção dos campos CSV
  main.js      # Interface, formulários, eventos e chamadas das regras
  ui.js        # Layout, ícones, escape de texto e mensagens
  base.css     # Estilos compartilhados da identidade visual
  app.css      # Tabelas, cartões, formulários e responsividade
tests/
  domain.test.js
public/
  favicon.svg
```

Os nove testes automatizados usam `node:test` e cobrem saldo, alertas, validação, ajustes, exclusão, filtros, persistência, falha de armazenamento e CSV.

## Publicação gratuita no Render

1. Envie o código a um repositório Git, incluindo `package-lock.json`; não envie `node_modules`.
2. No Render, escolha **New → Static Site** e conecte o repositório.
3. Se este projeto estiver dentro do repositório com os dois sistemas, use **Root Directory: `control-estoque`**. Se for um repositório individual, deixe vazio.
4. Use **Build Command: `npm ci && npm run build`** e **Publish Directory: `dist`**.
5. Faça o deploy. Não são necessárias variáveis de ambiente, API ou PostgreSQL.

O arquivo `render.yaml` contém a configuração para um repositório individual. Os commits seguintes podem gerar novos deploys. Sites estáticos têm hospedagem gratuita dentro dos limites de uso, conforme a [documentação oficial do Render](https://render.com/docs/static-sites). O formato do build segue a [orientação de publicação do Vite](https://vite.dev/guide/static-deploy#render).

Após publicar, cadastre um produto, registre uma entrada, recarregue e confira o saldo. Os dados de cada visitante ficam no próprio navegador. Esta entrega não publicou um site na sua conta.

**Autor:** Victor Gabriel Nunes  
**Contato:** [victorgabrielnunes2021@outlook.com](mailto:victorgabrielnunes2021@outlook.com)
