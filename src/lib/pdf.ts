// Geração de PDF do orçamento usando jsPDF + autotable (100% client-side)
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { brl, dateBR } from "./format";

export type QuoteLine = {
  item_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
};

export type QuotePdfInput = {
  customerName: string;
  customerNotes?: string | null;
  createdAt: string;
  items: QuoteLine[];
  total: number;
  quoteId?: string;
};

export function generateQuotePdf(input: QuotePdfInput) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // Cabeçalho com "logo" textual
  doc.setFillColor(28, 55, 130); // azul elétrico
  doc.rect(0, 0, pageWidth, 90, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("LOJA DO ELETRICISTA", margin, 45);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("Material elétrico • Orçamentos e vendas", margin, 65);

  // Bloco lado direito
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("ORÇAMENTO", pageWidth - margin, 45, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Emitido em ${dateBR(input.createdAt)}`, pageWidth - margin, 62, { align: "right" });
  if (input.quoteId) {
    doc.text(`Nº ${input.quoteId.slice(0, 8).toUpperCase()}`, pageWidth - margin, 76, {
      align: "right",
    });
  }

  // Cliente
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text("Cliente / Empresa", margin, 120);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text(input.customerName, margin, 138);
  if (input.customerNotes) {
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    const lines = doc.splitTextToSize(input.customerNotes, pageWidth - margin * 2);
    doc.text(lines, margin, 154);
  }

  // Tabela
  autoTable(doc, {
    startY: 180,
    margin: { left: margin, right: margin },
    head: [["Item", "Qtd", "Valor unit.", "Subtotal"]],
    body: input.items.map((it) => [
      it.item_name,
      String(it.quantity),
      brl(it.unit_price),
      brl(it.line_total),
    ]),
    styles: { font: "helvetica", fontSize: 10, cellPadding: 8 },
    headStyles: { fillColor: [28, 55, 130], textColor: 255, fontStyle: "bold" },
    columnStyles: {
      1: { halign: "center", cellWidth: 60 },
      2: { halign: "right", cellWidth: 100 },
      3: { halign: "right", cellWidth: 110 },
    },
    alternateRowStyles: { fillColor: [246, 248, 252] },
  });

  const finalY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // Total
  doc.setDrawColor(28, 55, 130);
  doc.setLineWidth(1);
  doc.line(pageWidth - margin - 220, finalY, pageWidth - margin, finalY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(30, 30, 30);
  doc.text("TOTAL", pageWidth - margin - 220, finalY + 22);
  doc.setFontSize(16);
  doc.setTextColor(28, 55, 130);
  doc.text(brl(input.total), pageWidth - margin, finalY + 22, { align: "right" });

  // Rodapé
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text(
    "Orçamento válido por 7 dias. Valores sujeitos a alteração sem aviso prévio.",
    margin,
    doc.internal.pageSize.getHeight() - 30,
  );

  doc.save(`orcamento-${input.customerName.replace(/\s+/g, "_").toLowerCase()}.pdf`);
}
