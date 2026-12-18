import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { formatDay, money } from "./format";
import { lineAmount, invoiceTotal, type Invoice, type Profile } from "./models";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function invoiceHtml(invoice: Invoice, profile: Profile): string {
  const total = invoiceTotal(invoice);
  const rows = invoice.lines
    .map((line) => {
      return `<tr>
        <td>${escapeHtml(line.description || line.kind)}</td>
        <td>${escapeHtml(line.kind)}</td>
        <td class="num">${line.quantity}</td>
        <td class="num">${money(line.unitPrice)}</td>
        <td class="num">${money(lineAmount(line))}</td>
      </tr>`;
    })
    .join("");
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, Helvetica, Arial, sans-serif; color: #14202b; margin: 36px; }
    h1 { font-size: 28px; margin: 0 0 4px; letter-spacing: -0.4px; }
    .muted { color: #5d6b7a; }
    .row { display: flex; justify-content: space-between; gap: 24px; }
    table { width: 100%; border-collapse: collapse; margin-top: 28px; }
    th { text-align: left; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #5d6b7a; border-bottom: 1px solid #d5dde6; padding: 8px 0; }
    td { border-bottom: 1px solid #eef2f6; padding: 10px 0; font-size: 14px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { margin-top: 18px; text-align: right; font-size: 22px; font-weight: 700; }
    .badge { display: inline-block; padding: 4px 8px; border-radius: 999px; background: #e8f8ef; color: #0b6b3a; font-size: 12px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="row">
    <div>
      <h1>${escapeHtml(profile.businessName || "Prelix AI for Contractors")}</h1>
      <div class="muted">${escapeHtml(profile.ownerName)}</div>
      <div class="muted">${escapeHtml(profile.address)}</div>
      <div class="muted">${escapeHtml(profile.phone)} ${escapeHtml(profile.email)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:13px; letter-spacing:0.14em; font-weight:700;">INVOICE</div>
      <div style="font-size:20px; font-weight:700;">${escapeHtml(invoice.number)}</div>
      <div class="badge">${invoice.status === "paid" ? "PAID" : "DUE"}</div>
      <div class="muted" style="margin-top:8px;">Due ${escapeHtml(formatDay(invoice.dueDate + "T12:00:00"))}</div>
    </div>
  </div>
  <div style="margin-top:28px;">
    <div style="font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#5d6b7a;">Bill to</div>
    <div style="font-size:18px; font-weight:700;">${escapeHtml(invoice.clientName)}</div>
    <div class="muted">${escapeHtml(invoice.clientAddress)}</div>
    <div class="muted">${escapeHtml(invoice.clientEmail)}</div>
  </div>
  <table>
    <thead>
      <tr><th>Description</th><th>Type</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="total">Total ${money(total)}</div>
  ${invoice.notes ? `<p class="muted">${escapeHtml(invoice.notes)}</p>` : ""}
  <p class="muted">Prepared with Prelix AI for Contractors.</p>
</body>
</html>`;
}

export async function shareInvoice(invoice: Invoice, profile: Profile): Promise<void> {
  const file = await Print.printToFileAsync({ html: invoiceHtml(invoice, profile) });
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/pdf",
    UTI: "com.adobe.pdf",
    dialogTitle: invoice.number,
  });
}
