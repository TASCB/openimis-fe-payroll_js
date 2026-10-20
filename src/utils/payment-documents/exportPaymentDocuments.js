import autoTable from 'jspdf-autotable';
import {
  BRAND,
  DEFAULT_TITLES,
  createProtectedPdf,
  drawDocumentHeader,
  drawFooter,
  drawMetadataBoxes,
  drawSummaryBox,
  drawWatermark,
  formatCurrency,
  loadTasafPdfAssets,
} from './pdfCore';
import { amountInSwahili, code128Widths } from './slipHelpers';

export const DEFAULT_SLIP_DISCLAIMER = '** Kama kiasi cha malipo sio sahihi tafadhali wasilisha madai yako kwenye kamati husika ya kijiji kwa ajili ya marekebisho kabla ya tarehe ya malipo yanayofuata';
export const DEFAULT_SLIP_HELP_LINE = 'Kwa maulizo piga namba 0800 110 057';

export const demoPaymentSlipPayload = {
  fileName: 'TASAF_Payment_Slip_Scaffold.pdf',
  security: { enabled: true },
  payCode: '01022025',
  payee: { name: 'AGNESS FAUSTINI MASSO', idNumber: '02041310438750' },
  area: [
    { label: 'Halmashauri', value: 'KARATU' },
    { label: 'Kata', value: 'MBULUMBULU' },
    { label: 'Kijiji / Mtaa', value: 'KITETE' },
    { label: 'Kipindi cha malipo', value: '01/02/2025 - 28/02/2025' },
    { label: 'Mwakilishi', value: 'AGNESS FAUSTIN MASONG' },
    { label: 'Njia ya malipo', value: 'HALOPESA' },
  ],
  breakdown: [
    { label: 'Ruzuku isiyo na Masharti', amount: 0, group: 'left' },
    { label: 'Malipo ya watoto < 18', amount: 10000, group: 'left' },
    { label: 'Malipo ya Ulemavu', amount: 0, group: 'left' },
    { label: 'Malipo ya Watoto, Walio Shule ya Msingi', amount: 8000, group: 'left' },
    { label: 'Sekondari/Malipo ya Kufunga Mradi', amount: 12000, group: 'left' },
    { label: 'Malipo ambayo hayakuchukuliwa kipindi kilichopita', amount: 0, group: 'left' },
    { label: 'Adhabu ya kutotimiza masharti ya Elimu', amount: 0, group: 'right' },
    { label: 'Adhabu ya kutotimiza masharti ya Afya', amount: 0, group: 'right' },
    { label: 'Malipo yaliyozidishwa Kipindi cha nyuma', amount: 0, group: 'right' },
  ],
  totals: {
    leftLabel: 'Jumla Ndogo ya Dhana ya Malipo',
    leftAmount: 30000,
    rightLabel: 'Jumla Ndogo ya Dhana ya Makato',
    rightAmount: 0,
    totalLabel: 'JUMLA YA MALIPO',
    totalAmount: 30000,
  },
  disclaimer: DEFAULT_SLIP_DISCLAIMER,
  helpLine: DEFAULT_SLIP_HELP_LINE,
};

function drawPaylistSummaryPage(doc, assets, payload, title) {
  const summary = payload.breakdownSummary;
  if (!summary) return;
  const left = summary.paymentLeft || [];
  const right = summary.deductionRight || [];
  if (left.length === 0 && right.length === 0) return;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  doc.addPage('a4', 'portrait');

  const maxRows = Math.max(left.length, right.length);
  const body = [];
  for (let i = 0; i < maxRows; i += 1) {
    const l = left[i];
    const r = right[i];
    body.push([
      l?.label || '',
      l ? formatCurrency(l.amount) : '',
      r?.label || '',
      r ? formatCurrency(r.amount) : '',
    ]);
  }

  const paymentTotal = left.reduce((acc, row) => acc + (parseFloat(row.amount) || 0), 0);
  const deductionTotal = right.reduce((acc, row) => acc + (parseFloat(row.amount) || 0), 0);
  const amountCell = (value) => ({ content: formatCurrency(value), styles: { halign: 'right' } });
  const foot = [[
    summary.paymentTotalLabel || 'Jumla Ndogo ya Dhana ya Malipo',
    amountCell(paymentTotal),
    summary.deductionTotalLabel || 'Jumla Ndogo ya Dhana ya Makato',
    amountCell(deductionTotal),
  ]];
  if (summary.grandTotalLabel) {
    foot.push([
      { content: summary.grandTotalLabel, colSpan: 3 },
      amountCell(paymentTotal - deductionTotal),
    ]);
  }

  autoTable(doc, {
    startY: 48,
    head: [['DHANA YA MALIPO', 'KIASI', 'DHANA YA MAKATO', 'KIASI']],
    body,
    foot,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2.5, valign: 'middle' },
    headStyles: {
      fillColor: BRAND.primary,
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: [250, 250, 250],
      textColor: BRAND.ink,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: BRAND.altRow },
    columnStyles: {
      0: { cellWidth: 60 },
      1: { cellWidth: 33, halign: 'right' },
      2: { cellWidth: 60 },
      3: { cellWidth: 33, halign: 'right' },
    },
    margin: { left: margin, right: margin, top: 52 },
    didDrawPage: () => {
      drawWatermark(doc, assets, pageWidth, pageHeight);
      drawDocumentHeader({
        doc, assets, title, pageWidth, margin,
        organizationName: payload.organizationName,
        programName: payload.programName,
      });
      drawFooter(doc);
    },
  });
}

export async function exportPaylistPdf(payload) {
  const assets = await loadTasafPdfAssets();
  const doc = createProtectedPdf({ orientation: 'portrait', protection: payload.security });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const title = payload.title || 'ORODHA YA MALIPO YA WALENGWA YA KIJIJI';

  drawDocumentHeader({ doc, assets, title, pageWidth, margin });

  let contentY = 48;
  contentY = drawMetadataBoxes({
    doc,
    margin,
    pageWidth,
    startY: contentY,
    items: payload.metadata || [],
  });
  contentY += 6;

  if (payload.summaryText) {
    contentY = drawSummaryBox({
      doc,
      margin,
      pageWidth,
      startY: contentY,
      title: 'Muhtasari',
      text: payload.summaryText,
    });
    contentY += 8;
  }

  drawWatermark(doc, assets, pageWidth, pageHeight);

  const columns = payload.columns || [];
  const rows = (payload.items || []).map((item, index) => [
    index + 1,
    ...columns.map((column) => column.value(item) || '-'),
  ]);
  const columnStyles = { 0: { cellWidth: 12, halign: 'center' } };
  columns.forEach((column, index) => {
    columnStyles[index + 1] = column.halign
      ? { cellWidth: column.width, halign: column.halign }
      : { cellWidth: column.width };
  });

  autoTable(doc, {
    startY: contentY,
    head: [['Na.', ...columns.map((column) => column.header)]],
    body: rows,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: BRAND.primary,
      textColor: 255,
      fontStyle: 'bold',
      halign: 'center',
    },
    alternateRowStyles: {
      fillColor: BRAND.altRow,
    },
    columnStyles,
    margin: {
      left: margin,
      right: margin,
      top: 52,
    },
    didDrawPage: () => {
      const pageNumber = doc.getCurrentPageInfo().pageNumber;
      if (pageNumber > 1) {
        drawDocumentHeader({
        doc, assets, title, pageWidth, margin,
        organizationName: payload.organizationName,
        programName: payload.programName,
      });
      }
      drawWatermark(doc, assets, pageWidth, pageHeight);
      drawFooter(doc);
    },
  });

  drawPaylistSummaryPage(doc, assets, payload, title);

  doc.save(payload.fileName || 'TASAF_Paylist.pdf');
}

const SLIP_LAYOUT = {
  margin: 6,
  gap: 4,
  footerSpace: 12,
  perPage: 3,
};

const SLIP_COLORS = {
  line: [214, 224, 224],
  band: [226, 238, 236],
  label: [110, 120, 120],
};

const slipMoney = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

const firstLine = (doc, text, width) => doc.splitTextToSize(String(text ?? '-'), width)[0] || '-';

function drawSlipLabel(doc, text, x, y) {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(...SLIP_COLORS.label);
  doc.text(String(text).toUpperCase(), x, y);
}

function drawSlipLogo(doc, assets, cx, cy, size) {
  if (!assets?.tasafLogo) return;
  try {
    doc.addImage(assets.tasafLogo.data, assets.tasafLogo.format, cx - size / 2, cy - size / 2, size, size);
  } catch (e) {
    // ignore
  }
}

function drawBarcode(doc, text, right, y, maxWidth, height) {
  const widths = code128Widths(text);
  const modules = widths.reduce((sum, w) => sum + w, 0);
  const unit = Math.min(0.33, maxWidth / modules);
  let cursor = right - modules * unit;
  doc.setFillColor(...BRAND.ink);
  widths.forEach((w, index) => {
    if (index % 2 === 0) doc.rect(cursor, y, w * unit, height, 'F');
    cursor += w * unit;
  });
}

function drawPaymentSlip(doc, assets, payload, {
  x, y, w, h,
}) {
  const pad = 6;
  const inner = w - pad * 2;
  const right = x + w - pad;

  if (assets?.tasafLogo && doc.GState) {
    doc.setGState(new doc.GState({ opacity: 0.06 }));
    drawSlipLogo(doc, assets, x + w / 2, y + 47, 38);
    doc.setGState(new doc.GState({ opacity: 1 }));
  }

  doc.setFillColor(...BRAND.primary);
  doc.rect(x, y, w, 13, 'F');
  doc.setFillColor(255, 255, 255);
  doc.circle(x + 9.5, y + 6.5, 4.6, 'F');
  drawSlipLogo(doc, assets, x + 9.5, y + 6.5, 6.6);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(payload.organizationName || DEFAULT_TITLES[0], x + w / 2, y + 5.6, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.text(`Hati ya Malipo · ${payload.programName || DEFAULT_TITLES[1]}`, x + w / 2, y + 9.8, { align: 'center' });

  const payCode = String(payload.payCode || '-');
  drawSlipLabel(doc, 'Namba ya malipo · Pay code', x + pad, y + 16.5);
  doc.setFont('courier', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...BRAND.primary);
  doc.text(payCode, x + pad, y + 21.6);
  if (payCode !== '-') drawBarcode(doc, payCode, right, y + 15, 90, 7);

  doc.setDrawColor(...SLIP_COLORS.line);
  doc.setLineWidth(0.2);
  doc.line(x, y + 24, x + w, y + 24);

  const payee = payload.payee || {};
  drawSlipLabel(doc, 'Mlengwa', x + pad, y + 27.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...BRAND.ink);
  doc.text(firstLine(doc, payee.name, inner), x + pad, y + 31.4);
  doc.setFontSize(6);
  doc.setTextColor(...SLIP_COLORS.label);
  doc.text('Namba ya kitambulisho:', x + pad, y + 34.6);
  const idX = x + pad + doc.getTextWidth('Namba ya kitambulisho:') + 1.2;
  doc.setFont('courier', 'bold');
  doc.setTextColor(...BRAND.ink);
  doc.text(String(payee.idNumber || '-'), idX, y + 34.6);

  doc.setFillColor(...SLIP_COLORS.band);
  doc.rect(x, y + 36.2, w, 4.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6);
  doc.setTextColor(...BRAND.primary);
  doc.text('ENEO NA KIPINDI', x + pad, y + 39.2);

  const area = payload.area || [];
  const columns = 5;
  const colWidth = inner / columns;
  area.forEach((item, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const cx = x + pad + col * colWidth;
    const cy = y + 43.6 + row * 7;
    drawSlipLabel(doc, item.label, cx, cy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRAND.ink);
    doc.text(firstLine(doc, item.value, colWidth - 2), cx, cy + 3.1);
  });

  doc.setDrawColor(...SLIP_COLORS.line);
  doc.line(x, y + 55, x + w, y + 55);

  const totals = payload.totals || {};
  drawSlipLabel(doc, 'Kiasi cha kulipwa', x + pad, y + 58.6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(18);
  doc.setTextColor(...BRAND.primary);
  doc.text(`TZS ${slipMoney(totals.totalAmount)}`, x + pad, y + 65.6);
  doc.setFontSize(6.2);
  doc.setTextColor(...BRAND.ink);
  doc.text(doc.splitTextToSize(amountInSwahili(totals.totalAmount), inner - 80).slice(0, 2), x + pad, y + 69.4);

  const boxX = right - 64;
  doc.setDrawColor(...SLIP_COLORS.line);
  doc.line(boxX - 3, y + 57, boxX - 3, y + 73);
  const components = (payload.breakdown || []).filter((row) => row.group !== 'right' && Number(row.amount));
  const rows = components.length && components.length <= 3
    ? components.map((row) => [row.label, row.amount])
    : [['Jumla ya malipo', totals.leftAmount]];
  rows.push(['Makato', totals.rightAmount]);
  let rowY = y + 58.6;
  doc.setFontSize(6.2);
  rows.forEach(([label, amount]) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...BRAND.ink);
    doc.text(firstLine(doc, label, 44), boxX, rowY);
    doc.text(slipMoney(amount), right, rowY, { align: 'right' });
    rowY += 3.1;
  });
  doc.line(boxX, rowY - 1.6, right, rowY - 1.6);
  doc.setFont('helvetica', 'bold');
  doc.text('Kulipwa', boxX, rowY + 1.2);
  doc.text(slipMoney(totals.totalAmount), right, rowY + 1.2, { align: 'right' });

  const sigGap = 8;
  const sigWidth = (inner - sigGap * 2) / 3;
  ['Sahihi / alama ya kidole', 'Tarehe ya kupokea', 'Jina la wakala wa malipo'].forEach((label, index) => {
    const sx = x + pad + index * (sigWidth + sigGap);
    doc.setDrawColor(...SLIP_COLORS.label);
    doc.line(sx, y + 79.4, sx + sigWidth, y + 79.4);
    drawSlipLabel(doc, label, sx, y + 81.8);
  });

  doc.setFillColor(...SLIP_COLORS.band);
  doc.rect(x, y + 83.2, w, h - 83.2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(...BRAND.ink);
  doc.text(firstLine(doc, payload.disclaimer || DEFAULT_SLIP_DISCLAIMER, inner), x + pad, y + 86.2);
  const [, helpText, helpNumber] = /^(.*?)\s*([\d][\d ]*)$/.exec(payload.helpLine || DEFAULT_SLIP_HELP_LINE)
    || [null, payload.helpLine || DEFAULT_SLIP_HELP_LINE, ''];
  doc.setFontSize(6.5);
  doc.text(helpText, x + pad, y + 89.3);
  const numberX = x + pad + doc.getTextWidth(helpText) + 1.5;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND.primary);
  doc.text(helpNumber, numberX, y + 89.4);

  doc.setDrawColor(...SLIP_COLORS.line);
  doc.setLineWidth(0.3);
  doc.rect(x, y, w, h);
  doc.setLineWidth(0.2);
  doc.setTextColor(...BRAND.ink);
}

function drawSlipCutLines(doc, pageWidth, ys) {
  doc.setDrawColor(...BRAND.muted);
  doc.setLineDashPattern([1.5, 1.5], 0);
  ys.forEach((lineY) => doc.line(3, lineY, pageWidth - 3, lineY));
  doc.setLineDashPattern([], 0);
}

export async function exportPaymentSlipPdf(payload = demoPaymentSlipPayload) {
  return exportPaymentSlipsPdf([payload], {
    fileName: payload.fileName,
    security: payload.security,
  });
}

export async function exportPaymentSlipsPdf(payloads, options = {}) {
  const list = Array.isArray(payloads) ? payloads.filter(Boolean) : [];
  if (list.length === 0) return;

  const assets = await loadTasafPdfAssets();
  const doc = createProtectedPdf({
    orientation: 'portrait',
    protection: options.security || list[0]?.security,
  });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const {
    margin, gap, footerSpace, perPage,
  } = SLIP_LAYOUT;
  const slipWidth = pageWidth - margin * 2;
  const slipHeight = (pageHeight - margin - footerSpace - gap * (perPage - 1)) / perPage;
  const slotY = (slot) => margin + slot * (slipHeight + gap);

  list.forEach((payload, index) => {
    const slot = index % perPage;
    if (slot === 0 && index > 0) {
      doc.addPage('a4', 'portrait');
    }
    if (slot === 0) {
      const onPage = Math.min(perPage, list.length - index);
      drawSlipCutLines(doc, pageWidth, Array.from({ length: onPage - 1 }, (_, k) => slotY(k + 1) - gap / 2));
      drawFooter(doc);
    }
    drawPaymentSlip(doc, assets, payload, {
      x: margin, y: slotY(slot), w: slipWidth, h: slipHeight,
    });
  });

  doc.save(options.fileName || 'TASAF_Payment_Slips.pdf');
}
