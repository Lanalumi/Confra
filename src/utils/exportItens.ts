export interface ExportableItem {
  nome: string;
  quantidade: number;
  preco: number;
  status: "COMPRAR" | "COMPRADO" | "BUSCANDO" | "NO_CARRINHO";
  buscadoPor?: { nome: string } | null;
}

const STATUS_LABELS: Record<ExportableItem["status"], string> = {
  COMPRAR: "Comprar",
  BUSCANDO: "Buscando",
  NO_CARRINHO: "No carrinho",
  COMPRADO: "Comprado",
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function downloadItensTXT(
  itens: ExportableItem[],
  titulo = "LISTA DE ITENS",
  filename = "lista-itens.txt",
) {
  const total = itens.reduce(
    (acc, item) => acc + item.preco * item.quantidade,
    0,
  );

  const lines = itens.map((item) => {
    const check =
      item.status === "COMPRADO" || item.status === "NO_CARRINHO"
        ? "[x]"
        : "[ ]";
    const buscando =
      item.status === "BUSCANDO" && item.buscadoPor?.nome
        ? ` (Buscando: ${item.buscadoPor.nome})`
        : "";
    const subtotal = (item.preco * item.quantidade).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

    return `${check} ${item.nome} — Qtd: ${item.quantidade} — ${subtotal} [${STATUS_LABELS[item.status]}]${buscando}`;
  });

  const totalFormatado = total.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const txtContent = [
    titulo,
    "========================================",
    ...lines,
    "========================================",
    `Total estimado: ${totalFormatado}`,
  ].join("\n");

  const blob = new Blob([txtContent], { type: "text/plain;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportItensPDF(
  itens: ExportableItem[],
  titulo = "Lista de Itens",
) {
  const total = itens.reduce(
    (acc, item) => acc + item.preco * item.quantidade,
    0,
  );
  const dataGeracao = new Date().toLocaleDateString("pt-BR");

  const rowsHtml = itens
    .map((item) => {
      const subtotal = (item.preco * item.quantidade).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });
      const unitario = item.preco.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });
      const responsavel =
        item.status === "BUSCANDO" && item.buscadoPor?.nome
          ? ` (${escapeHtml(item.buscadoPor.nome)})`
          : "";

      return `
          <tr>
            <td>${escapeHtml(item.nome)}</td>
            <td style="text-align:center;">${item.quantidade}</td>
            <td style="text-align:right;">${unitario}</td>
            <td style="text-align:right;">${subtotal}</td>
            <td>${STATUS_LABELS[item.status]}${responsavel}</td>
          </tr>
        `;
    })
    .join("");

  const totalFormatado = total.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(titulo)}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
            h1 { font-size: 20px; margin: 0 0 4px; }
            p.meta { font-size: 12px; color: #6b7280; margin: 0 0 16px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
            th { background-color: #f3f4f6; font-weight: 600; }
            tfoot td { font-weight: 700; background-color: #f9fafb; }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(titulo)}</h1>
          <p class="meta">Gerado em ${dataGeracao} • ${itens.length} ${
            itens.length === 1 ? "item" : "itens"
          }</p>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th style="text-align:center;">Qtd</th>
                <th style="text-align:right;">Unitário</th>
                <th style="text-align:right;">Subtotal</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            <tfoot>
              <tr>
                <td colspan="3">Total estimado</td>
                <td style="text-align:right;">${totalFormatado}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </body>
      </html>
    `;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  iframe.contentWindow?.focus();
  iframe.contentWindow?.print();

  setTimeout(() => {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }, 1000);
}
