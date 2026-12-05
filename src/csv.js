function cell(value) {
  let text = String(value);
  // Prevent a product name or note from becoming a spreadsheet formula.
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text))
    text = "'" + text;
  return `"${text.replaceAll('"', '""')}"`;
}
export const rowsToCSV = (rows) =>
  "\uFEFF" + rows.map((row) => row.map(cell).join(";")).join("\r\n");
const decimal = (cents) => (cents / 100).toFixed(2).replace(".", ",");
export function productsCSV(products) {
  return rowsToCSV([
    [
      "id",
      "nome",
      "categoria",
      "preco",
      "quantidade",
      "estoque_minimo",
      "valor_em_estoque",
    ],
    ...products.map((p) => [
      p.id,
      p.name,
      p.category,
      decimal(p.priceCents),
      p.quantity,
      p.minimum,
      decimal(p.quantity * p.priceCents),
    ]),
  ]);
}
export function movementsCSV(movements) {
  return rowsToCSV([
    [
      "id",
      "produto_id",
      "produto",
      "categoria",
      "tipo",
      "variacao",
      "saldo_apos",
      "motivo",
      "data_iso",
    ],
    ...movements.map((m) => [
      m.id,
      m.productId,
      m.productName,
      m.category,
      m.type,
      m.delta,
      m.balance,
      m.reason,
      m.at,
    ]),
  ]);
}
