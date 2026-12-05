import "./base.css";
import "./app.css";
import { shell, icon, escapeHTML as esc, toast } from "./ui.js";
import { load, save, STORAGE_KEY } from "./storage.js";
import {
  demoState,
  createProduct,
  updateProduct,
  removeProduct,
  registerMovement,
  parsePrice,
  summarize,
  stockStatus,
  filterProducts,
} from "./domain.js";
import { productsCSV, movementsCSV } from "./csv.js";

let { state, warning } = load();
let section = "products",
  editingId = null,
  deletingId = null,
  page = 1;
const filters = { search: "", category: "", lowOnly: false };
const currency = (cents) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );
const count = (n) => n.toLocaleString("pt-BR");
const dateTime = (iso) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(iso));
const nav = () =>
  `<button data-nav="products" class="nav-button ${section === "products" ? "active" : ""}">${icon("box")}<span>Visão geral</span></button><button data-nav="history" class="nav-button ${section === "history" ? "active" : ""}">${icon("clock")}<span>Movimentações</span></button>`;

document.querySelector("#app").innerHTML = shell({
  name: "Estoque sob controle.",
  section: "Gestão de estoque",
  subtitle:
    "Produtos organizados, movimentações registradas e decisões com mais clareza.",
  kind: "box",
  content: `
  <div class="page-heading"><div><p class="eyebrow">OPERAÇÃO / INVENTÁRIO</p><h1>ControlEstoque</h1><p class="page-subtitle">Saiba o que entra, o que sai e o que precisa de reposição.</p></div><div class="heading-actions"><button id="new-movement">${icon("reset", 17)}Registrar movimentação</button><button class="primary" id="new-product">${icon("plus", 18)}Novo produto</button></div></div>
  <nav class="mobile-nav" aria-label="Seções do estoque">${nav()}</nav>
  <div id="storage-warning" class="warning" role="alert" hidden></div><section id="stats" class="stats four" aria-label="Indicadores de todo o estoque"></section>
  <div id="low-banner" class="banner" hidden></div><section class="panel" id="content"></section>
  <div class="intro-note">${icon("shield", 17)}<span>Demonstração local. As alterações ficam salvas neste navegador.</span><button class="ghost" id="restore">Restaurar demonstração</button></div>
  <dialog id="product-dialog" aria-labelledby="product-dialog-title"><form id="product-form"><div class="dialog-head"><div><p class="eyebrow">CATÁLOGO DE PRODUTOS</p><h2 id="product-dialog-title">Novo produto</h2></div><button type="button" class="ghost icon-button" data-close="product-dialog" aria-label="Fechar cadastro">${icon("close")}</button></div><div class="dialog-body"><label>Nome<input name="name" required maxlength="120" placeholder="Ex.: Caneca cerâmica"></label><label>Categoria<input name="category" required maxlength="60" list="categories" placeholder="Ex.: Casa e decoração"><datalist id="categories"></datalist></label><label>Preço unitário<div class="currency-input"><span>R$</span><input name="price" aria-label="Preço unitário" required inputmode="decimal" placeholder="25,50"></div></label><div class="form-row"><label>Quantidade<input name="quantity" type="number" min="0" max="1000000" step="1" value="0" required></label><label>Estoque mínimo<input name="minimum" type="number" min="0" max="1000000" step="1" value="5" required></label></div><p class="field-help">Ao editar a quantidade, a diferença será registrada como ajuste no histórico.</p><p class="form-error" id="product-error" role="alert"></p></div><div class="dialog-actions"><button type="button" data-close="product-dialog">Cancelar</button><button class="primary" type="submit">Salvar produto</button></div></form></dialog>
  <dialog id="movement-dialog" aria-labelledby="movement-title"><form id="movement-form"><div class="dialog-head"><h2 id="movement-title">Registrar movimentação</h2><button type="button" class="ghost icon-button" data-close="movement-dialog" aria-label="Fechar movimentação">${icon("close")}</button></div><div class="dialog-body"><label>Produto<select name="productId" aria-label="Produto" required></select></label><div class="form-notice" id="available-stock"></div><div class="form-row"><label>Tipo<select name="type" aria-label="Tipo"><option>Entrada</option><option>Saída</option></select></label><label>Quantidade<input name="quantity" type="number" min="1" max="1000000" step="1" required value="1"></label></div><label>Motivo<textarea name="reason" required maxlength="300" placeholder="Ex.: Reposição do fornecedor ou venda ao cliente."></textarea></label><p class="form-error" id="movement-error" role="alert"></p></div><div class="dialog-actions"><button type="button" data-close="movement-dialog">Cancelar</button><button class="primary" type="submit">Confirmar movimentação</button></div></form></dialog>
  <dialog id="delete-dialog" aria-labelledby="delete-title"><div class="dialog-head"><h2 id="delete-title">Excluir produto?</h2></div><div class="dialog-body"><p id="delete-description"></p><p class="form-notice danger-note">O produto e seu saldo sairão do catálogo. As movimentações anteriores serão preservadas no histórico.</p><p class="form-error" id="delete-error" role="alert"></p></div><div class="dialog-actions"><button data-close="delete-dialog" autofocus>Cancelar</button><button class="danger" id="confirm-delete">Excluir produto</button></div></dialog>
  <dialog id="restore-dialog" aria-labelledby="restore-title"><div class="dialog-head"><h2 id="restore-title">Restaurar demonstração?</h2></div><div class="dialog-body"><p>Os produtos e todo o histórico atual serão substituídos pelos exemplos iniciais. Esta ação não pode ser desfeita.</p><p class="form-error" id="restore-error" role="alert"></p></div><div class="dialog-actions"><button data-close="restore-dialog" autofocus>Cancelar</button><button class="danger" id="confirm-restore">Restaurar demonstração</button></div></dialog>`,
});
document.querySelector(".nav-active").outerHTML =
  `<nav class="app-nav" aria-label="Menu principal">${nav()}</nav>`;
function persist(next) {
  summarize(next.products);
  save(next);
  state = next;
  warning = "";
  render();
}
function showWarning() {
  const el = document.querySelector("#storage-warning");
  el.textContent = warning;
  el.hidden = !warning;
}
function renderStats() {
  const s = summarize(state.products);
  document.querySelector("#stats").innerHTML = [
    ["Produtos cadastrados", count(s.products), "Itens no catálogo", "box", ""],
    [
      "Unidades disponíveis",
      count(s.units),
      "Saldo total de mercadorias",
      "grid",
      "",
    ],
    [
      "Valor em estoque",
      currency(s.valueCents),
      "Quantidade × preço atual",
      "money",
      "featured",
    ],
    [
      "Precisam de atenção",
      count(s.low),
      "No mínimo ou abaixo dele",
      "info",
      "",
    ],
  ]
    .map(
      ([label, value, note, symbol, extra]) =>
        `<article class="stat ${extra}"><span class="stat-icon">${icon(symbol)}</span><p class="stat-label">${label}</p><div class="stat-value ${extra ? "money-value" : ""}">${value}</div><p class="stat-note">${note}</p></article>`,
    )
    .join("");
  const banner = document.querySelector("#low-banner");
  banner.hidden = !s.low || section === "history";
  banner.innerHTML = `<div>${icon("info", 20)}<span><strong>${s.low} ${s.low === 1 ? "produto precisa" : "produtos precisam"} de reposição.</strong> Confira os itens no estoque mínimo ou abaixo dele.</span></div><button id="show-low">Ver produtos</button>`;
}
function renderContent() {
  const node = document.querySelector("#content");
  if (section === "products") {
    const categories = [...new Set(state.products.map((p) => p.category))].sort(
      (a, b) => a.localeCompare(b, "pt-BR"),
    );
    if (filters.category && !categories.includes(filters.category))
      filters.category = "";
    node.innerHTML = `<div class="panel-heading"><div><h2>Catálogo de produtos <span class="pill">${state.products.length}</span></h2><p>Acompanhe saldos e mantenha o cadastro em dia.</p></div><button id="export-products">${icon("file", 16)}Exportar produtos</button></div><div class="table-toolbar"><label class="search-box"><span class="sr-only">Pesquisar produto</span>${icon("search", 18)}<input id="search" type="search" placeholder="Pesquisar pelo nome..." value="${esc(filters.search)}"></label><label class="sr-only" for="category-filter">Filtrar por categoria</label><select id="category-filter"><option value="">Todas as categorias</option>${categories.map((c) => `<option ${c === filters.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select><label class="filter-check"><input id="low-filter" type="checkbox" ${filters.lowOnly ? "checked" : ""}>Somente estoque baixo</label></div><div class="table-scroll" role="region" aria-label="Produtos em estoque" tabindex="0"><table class="inventory-table"><thead><tr><th scope="col">Produto</th><th scope="col" class="numeric">Preço unitário</th><th scope="col" class="numeric">Saldo</th><th scope="col" class="numeric">Mínimo</th><th scope="col">Situação</th><th scope="col">Ações</th></tr></thead><tbody id="products-table"></tbody></table></div><div class="table-empty" id="empty-products" hidden><h3>Nenhum produto encontrado</h3><p>Altere os filtros ou cadastre um novo produto.</p></div><div class="table-footer" id="products-summary" role="status"></div>`;
    renderProducts();
  } else {
    node.innerHTML = `<div class="panel-heading"><div><h2>Histórico de movimentações <span class="pill">${state.movements.length}</span></h2><p>Entradas, saídas e ajustes, do mais recente ao mais antigo.</p></div><button id="export-history">${icon("file", 16)}Exportar histórico</button></div><div class="table-scroll" role="region" aria-label="Histórico de estoque" tabindex="0"><table><thead><tr><th scope="col">Data e hora</th><th scope="col">Produto</th><th scope="col">Tipo</th><th scope="col" class="numeric">Variação</th><th scope="col" class="numeric">Saldo após</th><th scope="col">Motivo</th></tr></thead><tbody id="history-table"></tbody></table></div><div class="table-footer"><span id="history-summary"></span><div class="pagination"><button id="previous">Anterior</button><span id="page-info"></span><button id="next">Próxima</button></div></div>`;
    renderHistory();
  }
}
function renderProducts() {
  const products = filterProducts(
    state.products,
    filters.search,
    filters.category,
    filters.lowOnly,
  );
  document.querySelector("#products-table").innerHTML = products
    .map((p) => {
      const status = stockStatus(p),
        color =
          p.quantity === 0 ? "bad" : p.quantity <= p.minimum ? "warn" : "good";
      return `<tr><td class="name-cell">${esc(p.name)}<small>${esc(p.category)}</small></td><td class="numeric" data-label="Preço unitário">${currency(p.priceCents)}</td><td class="numeric" data-label="Saldo"><span class="stock-number">${count(p.quantity)}</span><span class="stock-bar ${color}" style="--fill:${Math.min(100, (p.quantity / Math.max(1, p.minimum * 3)) * 100)}%"><i></i></span></td><td class="numeric muted" data-label="Mínimo">${count(p.minimum)}</td><td data-label="Situação"><span class="badge ${color}">${status}</span></td><td class="actions-cell"><div class="table-actions"><button data-move="${p.id}" aria-label="Movimentar ${esc(p.name)}">Movimentar</button><button data-edit="${p.id}" aria-label="Editar ${esc(p.name)}">Editar</button><button class="danger-text" data-delete="${p.id}" aria-label="Excluir ${esc(p.name)}">Excluir</button></div></td></tr>`;
    })
    .join("");
  document.querySelector("#empty-products").hidden = products.length > 0;
  document.querySelector("#products-summary").textContent =
    `${products.length} de ${state.products.length} produtos · Indicadores consideram todo o estoque. Exportação inclui todo o catálogo.`;
}
function renderHistory() {
  const total = state.movements.length,
    maxPage = Math.max(1, Math.ceil(total / 20));
  page = Math.min(page, maxPage);
  document.querySelector("#history-table").innerHTML = state.movements
    .slice((page - 1) * 20, page * 20)
    .map(
      (m) =>
        `<tr><td style="white-space:nowrap">${dateTime(m.at)}</td><td class="name-cell">${esc(m.productName)}<small>${esc(m.category)}${state.products.some((p) => p.id === m.productId) ? "" : " · produto excluído"}</small></td><td><span class="badge ${m.type === "Entrada" ? "good" : m.type === "Saída" ? "warn" : "neutral"}">${m.type}</span></td><td class="numeric ${m.delta > 0 ? "delta-positive" : m.delta < 0 ? "delta-negative" : ""}">${m.delta > 0 ? "+" : ""}${count(m.delta)}</td><td class="numeric">${count(m.balance)}</td><td class="history-note">${esc(m.reason)}</td></tr>`,
    )
    .join("");
  document.querySelector("#history-summary").textContent =
    `${total} registros · Saldos preservados no momento de cada ação`;
  document.querySelector("#page-info").textContent = `${page} / ${maxPage}`;
  document.querySelector("#previous").disabled = page === 1;
  document.querySelector("#next").disabled = page === maxPage;
}
function render() {
  document.querySelector(".app-nav").innerHTML = nav();
  document.querySelector(".mobile-nav").innerHTML = nav();
  renderStats();
  renderContent();
  showWarning();
  document.querySelector("#new-movement").disabled = !state.products.length;
}
function openProduct(id = null) {
  editingId = id;
  const form = document.querySelector("#product-form");
  form.reset();
  document.querySelector("#product-error").textContent = "";
  document.querySelector("#product-dialog-title").textContent = id
    ? "Editar produto"
    : "Novo produto";
  document.querySelector("#categories").innerHTML = [
    ...new Set(state.products.map((p) => p.category)),
  ]
    .map((c) => `<option value="${esc(c)}">`)
    .join("");
  if (id) {
    const p = state.products.find((p) => p.id === id);
    for (const [key, value] of Object.entries({
      name: p.name,
      category: p.category,
      price: (p.priceCents / 100).toFixed(2).replace(".", ","),
      quantity: p.quantity,
      minimum: p.minimum,
    }))
      form.elements[key].value = value;
  }
  document.querySelector("#product-dialog").showModal();
}
function updateAvailable() {
  const form = document.querySelector("#movement-form"),
    p = state.products.find((p) => p.id === form.elements.productId.value);
  document.querySelector("#available-stock").textContent = p
    ? `Saldo disponível: ${count(p.quantity)} unidades. Estoque mínimo: ${count(p.minimum)}.`
    : "";
}
function openMovement(id) {
  const form = document.querySelector("#movement-form");
  form.reset();
  document.querySelector("#movement-error").textContent = "";
  form.elements.productId.innerHTML = filterProducts(state.products)
    .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`)
    .join("");
  if (id) form.elements.productId.value = id;
  updateAvailable();
  document.querySelector("#movement-dialog").showModal();
}
function download(content, filename) {
  const url = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("CSV exportado com sucesso.");
}
document.addEventListener("click", (event) => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.close)
    document.querySelector(`#${target.dataset.close}`).close();
  if (target.dataset.nav) {
    section = target.dataset.nav;
    page = 1;
    render();
  }
  if (target.dataset.edit) openProduct(target.dataset.edit);
  if (target.dataset.move) openMovement(target.dataset.move);
  if (target.dataset.delete) {
    deletingId = target.dataset.delete;
    document.querySelector("#delete-description").textContent =
      `Você está excluindo “${state.products.find((p) => p.id === deletingId).name}”.`;
    document.querySelector("#delete-error").textContent = "";
    document.querySelector("#delete-dialog").showModal();
  }
  if (target.id === "new-product") openProduct();
  if (target.id === "new-movement") openMovement();
  if (target.id === "show-low") {
    filters.lowOnly = true;
    renderContent();
  }
  if (target.id === "previous") {
    page--;
    renderHistory();
  }
  if (target.id === "next") {
    page++;
    renderHistory();
  }
  if (target.id === "export-products")
    download(productsCSV(state.products), "controlestoque-produtos.csv");
  if (target.id === "export-history")
    download(movementsCSV(state.movements), "controlestoque-movimentacoes.csv");
  if (target.id === "restore") {
    document.querySelector("#restore-error").textContent = "";
    document.querySelector("#restore-dialog").showModal();
  }
});
document.addEventListener("input", (event) => {
  if (event.target.id === "search") {
    filters.search = event.target.value;
    renderProducts();
  }
});
document.addEventListener("change", (event) => {
  if (event.target.id === "category-filter") {
    filters.category = event.target.value;
    renderProducts();
  }
  if (event.target.id === "low-filter") {
    filters.lowOnly = event.target.checked;
    renderProducts();
  }
  if (event.target.name === "productId") updateAvailable();
});
document.querySelector("#product-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const fields = {
      name: values.name,
      category: values.category,
      priceCents: parsePrice(values.price),
      quantity: Number(values.quantity),
      minimum: Number(values.minimum),
    };
    persist(
      editingId
        ? updateProduct(state, editingId, fields)
        : createProduct(state, fields),
    );
    document.querySelector("#product-dialog").close();
    toast(
      editingId
        ? "Produto atualizado. Alteração registrada no histórico."
        : "Produto cadastrado com sucesso.",
    );
  } catch (error) {
    document.querySelector("#product-error").textContent = error.message;
  }
});
document.querySelector("#movement-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    persist(
      registerMovement(state, { ...values, quantity: Number(values.quantity) }),
    );
    document.querySelector("#movement-dialog").close();
    toast(`${values.type} registrada. Saldo atualizado.`);
  } catch (error) {
    document.querySelector("#movement-error").textContent = error.message;
  }
});
document.querySelector("#confirm-delete").addEventListener("click", () => {
  try {
    persist(removeProduct(state, deletingId));
    document.querySelector("#delete-dialog").close();
    toast("Produto excluído. O histórico foi preservado.");
  } catch (error) {
    document.querySelector("#delete-error").textContent = error.message;
  }
});
document.querySelector("#confirm-restore").addEventListener("click", () => {
  try {
    save(demoState());
    const loaded = load();
    state = loaded.state;
    warning = loaded.warning;
    Object.assign(filters, { search: "", category: "", lowOnly: false });
    page = 1;
    render();
    document.querySelector("#restore-dialog").close();
    toast("Demonstração restaurada.");
  } catch (error) {
    document.querySelector("#restore-error").textContent = error.message;
  }
});
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) {
    const loaded = load();
    state = loaded.state;
    warning = loaded.warning;
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    render();
    toast("Estoque atualizado por outra aba.");
  }
});
render();
