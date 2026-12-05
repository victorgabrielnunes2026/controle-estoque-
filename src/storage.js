import { demoState, productFields, summarize } from "./domain.js";
export const STORAGE_KEY = "vgn.control-estoque.v1";
export function validateState(state) {
  if (
    !state ||
    state.version !== 1 ||
    !Array.isArray(state.products) ||
    !Array.isArray(state.movements)
  )
    throw new Error("Formato de armazenamento inválido.");
  const ids = new Set(),
    movementIds = new Set();
  for (const p of state.products) {
    productFields(p);
    if (
      typeof p.id !== "string" ||
      !p.id ||
      ids.has(p.id) ||
      !Number.isFinite(Date.parse(p.createdAt)) ||
      !Number.isFinite(Date.parse(p.updatedAt))
    )
      throw new Error("Cadastro de produto inválido.");
    ids.add(p.id);
  }
  for (const m of state.movements) {
    if (
      !m ||
      typeof m.id !== "string" ||
      movementIds.has(m.id) ||
      typeof m.productId !== "string" ||
      typeof m.productName !== "string" ||
      typeof m.category !== "string" ||
      typeof m.reason !== "string" ||
      ![
        "Entrada",
        "Saída",
        "Cadastro",
        "Edição",
        "Ajuste",
        "Exclusão",
      ].includes(m.type) ||
      !Number.isSafeInteger(m.delta) ||
      !Number.isSafeInteger(m.balance) ||
      m.balance < 0 ||
      !Number.isFinite(Date.parse(m.at))
    )
      throw new Error("Histórico de movimentações inválido.");
    movementIds.add(m.id);
  }
  summarize(state.products);
  return state;
}
export function load(storage = localStorage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw !== null)
      return { state: validateState(JSON.parse(raw)), warning: "" };
    const state = demoState();
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { state, warning: "" };
  } catch {
    return {
      state: demoState(),
      warning:
        "Os dados locais não puderam ser carregados. Exibindo uma demonstração temporária. Use “Restaurar demonstração” para substituir o conteúdo inválido.",
    };
  }
}
export function save(state, storage = localStorage) {
  validateState(state);
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    throw new Error(
      "Não foi possível salvar no navegador. Verifique o espaço e as permissões de armazenamento. Nenhuma alteração foi aplicada.",
    );
  }
}
