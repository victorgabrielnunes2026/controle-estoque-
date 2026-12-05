import test from "node:test";
import assert from "node:assert/strict";
import {
  createProduct,
  updateProduct,
  removeProduct,
  registerMovement,
  stockStatus,
  summarize,
  parsePrice,
  filterProducts,
} from "../src/domain.js";
import { save, load, validateState, STORAGE_KEY } from "../src/storage.js";
import { productsCSV, movementsCSV } from "../src/csv.js";
const fields = {
  name: "Caneca",
  category: "Casa",
  priceCents: 2550,
  quantity: 10,
  minimum: 5,
};
const initial = () =>
  createProduct(
    { version: 1, products: [], movements: [] },
    fields,
    "2026-12-05T12:00:00Z",
  );
test("cadastro e indicadores utilizam centavos e saldo inicial", () => {
  const state = initial();
  assert.equal(state.movements[0].type, "Cadastro");
  assert.deepEqual(summarize(state.products), {
    products: 1,
    units: 10,
    valueCents: 25500,
    low: 0,
  });
});
test("entradas e saídas atualizam saldo e preservam estado anterior", () => {
  const before = initial(),
    id = before.products[0].id;
  const incoming = registerMovement(before, {
    productId: id,
    type: "Entrada",
    quantity: 5,
    reason: "Reposição",
  });
  const outgoing = registerMovement(incoming, {
    productId: id,
    type: "Saída",
    quantity: 12,
    reason: "Venda",
  });
  assert.equal(before.products[0].quantity, 10);
  assert.equal(outgoing.products[0].quantity, 3);
  assert.equal(outgoing.movements[0].delta, -12);
  assert.equal(outgoing.movements[0].balance, 3);
  assert.equal(outgoing.movements.length, 3);
});
test("saída maior que saldo, saldo negativo, decimal e tipo inválido são bloqueados", () => {
  const state = initial(),
    id = state.products[0].id;
  for (const changes of [
    { quantity: 11 },
    { quantity: -1 },
    { quantity: 1.5 },
    { quantity: 0 },
    { type: "Ajustar" },
  ])
    assert.throws(() =>
      registerMovement(state, {
        productId: id,
        type: "Saída",
        quantity: 1,
        reason: "Venda",
        ...changes,
      }),
    );
  assert.equal(state.products[0].quantity, 10);
  assert.equal(state.movements.length, 1);
});
test("estoque no mínimo e estoque zerado têm alertas; saída exata é permitida", () => {
  const state = initial(),
    id = state.products[0].id;
  assert.equal(stockStatus({ ...fields, quantity: 5 }), "Estoque baixo");
  const empty = registerMovement(state, {
    productId: id,
    type: "Saída",
    quantity: 10,
    reason: "Venda",
  });
  assert.equal(stockStatus(empty.products[0]), "Sem estoque");
  assert.equal(summarize(empty.products).low, 1);
});
test("edição cria ajuste auditável e exclusão conserva o histórico", () => {
  const state = initial(),
    id = state.products[0].id;
  const edited = updateProduct(state, id, {
    ...fields,
    name: "Caneca azul",
    quantity: 7,
  });
  assert.equal(edited.movements[0].type, "Ajuste");
  assert.equal(edited.movements[0].delta, -3);
  const deleted = removeProduct(edited, id);
  assert.equal(deleted.products.length, 0);
  assert.equal(deleted.movements.length, 3);
  assert.equal(deleted.movements[2].productName, "Caneca");
  assert.equal(deleted.movements[0].type, "Exclusão");
});
test("preços, campos obrigatórios e limite de saldo são validados", () => {
  assert.equal(parsePrice("19,90"), 1990);
  assert.equal(parsePrice("0.10"), 10);
  for (const value of ["-1", "19,999", "1.234,56", "", "Infinity"])
    assert.throws(() => parsePrice(value));
  assert.throws(() => createProduct(initial(), { ...fields, name: " " }));
  assert.throws(() => createProduct(initial(), { ...fields, minimum: -1 }));
  const state = initial();
  assert.throws(() =>
    registerMovement(state, {
      productId: state.products[0].id,
      type: "Entrada",
      quantity: 1000000,
      reason: "Reposição",
    }),
  );
});
test("busca ignora acentos e combina categoria e alerta", () => {
  const products = [
    { ...fields, name: "Lápis", quantity: 2 },
    { ...fields, name: "Caneca", category: "Decoração" },
  ];
  assert.equal(filterProducts(products, "LAPIS", "Casa", true).length, 1);
  assert.equal(filterProducts(products, "Caneca", "Casa").length, 0);
});
test("persistência recupera produtos e histórico, e falhas de gravação são explícitas", () => {
  const memory = new Map(),
    storage = {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => memory.set(k, v),
    };
  const state = initial();
  save(state, storage);
  assert.deepEqual(load(storage).state, state);
  assert.throws(
    () =>
      save(state, {
        setItem() {
          throw new Error("quota");
        },
      }),
    /Nenhuma alteração/,
  );
  storage.setItem(STORAGE_KEY, "quebrado");
  assert.ok(load(storage).warning);
  assert.throws(() =>
    validateState({ version: 2, products: [], movements: [] }),
  );
});
test("CSV inclui BOM, ponto e vírgula, vírgula decimal, aspas e protege fórmulas", () => {
  const state = createProduct(
    { version: 1, products: [], movements: [] },
    { ...fields, name: '=HYPERLINK("x");Caneca' },
  );
  const csv = productsCSV(state.products);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"25,50"'));
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes('""x""'));
  assert.ok(movementsCSV(state.movements).includes("Cadastro"));
});
