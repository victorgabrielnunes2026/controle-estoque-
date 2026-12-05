export const MAX_QUANTITY = 1000000;
export function integer(value, label, min = 0, max = MAX_QUANTITY) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new Error(
      `${label}: informe um número inteiro entre ${min} e ${max}.`,
    );
  return value;
}
export function parsePrice(value) {
  const text = String(value).trim();
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(text))
    throw new Error("Preço: use um valor como 19,90, sem separador de milhar.");
  const [whole, decimal = ""] = text.replace(",", ".").split(".");
  return integer(
    Number(whole) * 100 + Number(decimal.padEnd(2, "0")),
    "Preço em centavos",
    0,
    100000000,
  );
}
function required(value, label, max) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max)
    throw new Error(`${label}: preencha com até ${max} caracteres.`);
  return value.trim();
}
export function productFields(fields) {
  return {
    name: required(fields.name, "Nome", 120),
    category: required(fields.category, "Categoria", 60),
    priceCents: integer(fields.priceCents, "Preço em centavos", 0, 100000000),
    quantity: integer(fields.quantity, "Quantidade"),
    minimum: integer(fields.minimum, "Estoque mínimo"),
  };
}
const timestamp = () => new Date().toISOString();
function movement(product, type, delta, balance, reason, at = timestamp()) {
  return {
    id: crypto.randomUUID(),
    productId: product.id,
    productName: product.name,
    category: product.category,
    type,
    delta,
    balance,
    reason,
    at,
  };
}
export function findProduct(state, id) {
  const product = state.products.find((p) => p.id === id);
  if (!product)
    throw new Error(
      "Produto não encontrado. Atualize a lista e tente novamente.",
    );
  return product;
}
export function createProduct(state, fields, at = timestamp()) {
  const data = productFields(fields);
  const product = {
    ...data,
    id: crypto.randomUUID(),
    createdAt: at,
    updatedAt: at,
  };
  return {
    ...state,
    products: [...state.products, product],
    movements: [
      movement(
        product,
        "Cadastro",
        product.quantity,
        product.quantity,
        "Saldo inicial do produto.",
        at,
      ),
      ...state.movements,
    ],
  };
}
export function updateProduct(state, id, fields, at = timestamp()) {
  const current = findProduct(state, id),
    data = productFields(fields);
  const updated = { ...current, ...data, updatedAt: at };
  const delta = data.quantity - current.quantity;
  const entry = movement(
    updated,
    delta === 0 ? "Edição" : "Ajuste",
    delta,
    data.quantity,
    delta === 0
      ? "Cadastro do produto atualizado."
      : `Saldo ajustado na edição: ${current.quantity} para ${data.quantity} unidades.`,
    at,
  );
  return {
    ...state,
    products: state.products.map((p) => (p.id === id ? updated : p)),
    movements: [entry, ...state.movements],
  };
}
export function removeProduct(state, id, at = timestamp()) {
  const product = findProduct(state, id);
  return {
    ...state,
    products: state.products.filter((p) => p.id !== id),
    movements: [
      movement(
        product,
        "Exclusão",
        -product.quantity,
        0,
        "Produto excluído; histórico anterior preservado.",
        at,
      ),
      ...state.movements,
    ],
  };
}
export function registerMovement(
  state,
  { productId, type, quantity, reason },
  at = timestamp(),
) {
  const product = findProduct(state, productId);
  if (!["Entrada", "Saída"].includes(type))
    throw new Error("Selecione Entrada ou Saída.");
  integer(quantity, "Quantidade", 1);
  const note = required(reason, "Motivo", 300);
  if (type === "Saída" && quantity > product.quantity)
    throw new Error(
      `Estoque insuficiente. Disponível: ${product.quantity} unidades.`,
    );
  const delta = type === "Entrada" ? quantity : -quantity;
  const balance = integer(product.quantity + delta, "Saldo resultante");
  return {
    ...state,
    products: state.products.map((p) =>
      p.id === productId ? { ...p, quantity: balance, updatedAt: at } : p,
    ),
    movements: [
      movement(product, type, delta, balance, note, at),
      ...state.movements,
    ],
  };
}
export function stockStatus(product) {
  return product.quantity === 0
    ? "Sem estoque"
    : product.quantity <= product.minimum
      ? "Estoque baixo"
      : "Disponível";
}
export function summarize(products) {
  const result = { products: products.length, units: 0, valueCents: 0, low: 0 };
  for (const product of products) {
    result.units += product.quantity;
    result.valueCents += product.quantity * product.priceCents;
    if (product.quantity <= product.minimum) result.low++;
  }
  if (
    !Number.isSafeInteger(result.valueCents) ||
    !Number.isSafeInteger(result.units)
  )
    throw new Error("O estoque total excede o limite de cálculo seguro.");
  return result;
}
export function filterProducts(
  products,
  search = "",
  category = "",
  lowOnly = false,
) {
  const normalize = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  return products
    .filter(
      (p) =>
        normalize(p.name).includes(normalize(search.trim())) &&
        (!category || p.category === category) &&
        (!lowOnly || p.quantity <= p.minimum),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
export function demoState() {
  let state = { version: 1, products: [], movements: [] };
  const initial = [
    ["Caneca cerâmica", "Casa e decoração", 2550, 38, 10],
    ["Caderno pontilhado", "Papelaria", 1890, 58, 15],
    ["Ecobag algodão", "Acessórios", 3500, 6, 8],
    ["Garrafa térmica", "Acessórios", 6990, 4, 5],
    ["Kit de canetas", "Papelaria", 1290, 25, 10],
    ["Organizador de mesa", "Casa e decoração", 4590, 0, 5],
    ["Bloco de notas", "Papelaria", 990, 42, 10],
    ["Porta-cartões", "Acessórios", 2200, 16, 5],
  ];
  const at = new Date(Date.now() - 86400000).toISOString();
  for (const [name, category, priceCents, quantity, minimum] of initial)
    state = createProduct(
      state,
      { name, category, priceCents, quantity, minimum },
      at,
    );
  state = registerMovement(state, {
    productId: state.products[0].id,
    type: "Entrada",
    quantity: 12,
    reason: "Reposição do fornecedor.",
  });
  state = registerMovement(state, {
    productId: state.products[1].id,
    type: "Saída",
    quantity: 8,
    reason: "Venda para a Papelaria Horizonte.",
  });
  return state;
}
