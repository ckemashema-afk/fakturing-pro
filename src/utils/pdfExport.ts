import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { Content, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import type { BillingDocument, CompanyProfile } from '../types/billing';
import {
  CASH_FISCAL_NOTE,
  DOCUMENT_TYPE_LABELS,
  NON_VAT_LEGAL_CLAUSE,
  PAYMENT_METHOD_LABELS,
  calculateDocumentTotals,
  calculateLineItemTotals,
  formatCompanyTaxLabel,
  formatEUR,
  formatNumberSI,
  formatSIDate,
} from './billing';
import { buildUpnQrPayload, formatUpnReference, shouldIncludeUpnQr } from './upnQr';

let fontsInitialized = false;

function ensurePdfMakeFonts(): void {
  if (fontsInitialized) return;
  const fontsModule = pdfFonts as unknown as Record<string, unknown>;
  const vfs =
    (fontsModule.pdfMake as { vfs?: Record<string, string> })?.vfs ??
    (fontsModule.default as Record<string, string>) ??
    fontsModule;

  if (typeof pdfMake.addVirtualFileSystem === 'function') {
    pdfMake.addVirtualFileSystem(vfs as Record<string, string>);
  } else {
    (pdfMake as unknown as { vfs: Record<string, string> }).vfs = vfs as Record<string, string>;
  }

  if (typeof pdfMake.setFonts === 'function') {
    pdfMake.setFonts({
      Roboto: {
        normal: 'Roboto-Regular.ttf',
        bold: 'Roboto-Medium.ttf',
        italics: 'Roboto-Italic.ttf',
        bolditalics: 'Roboto-MediumItalic.ttf',
      },
    });
  }
  fontsInitialized = true;
}

export function buildPdfFileName(doc: BillingDocument): string {
  const typeLabel = DOCUMENT_TYPE_LABELS[doc.type]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const safeNum = doc.number.replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${typeLabel}_${safeNum}.pdf`;
}

export function buildPdfDocumentDefinition(
  doc: BillingDocument,
  company: CompanyProfile,
): TDocumentDefinitions {
  const totals = calculateDocumentTotals(doc.items, company.inVatSystem);
  const typeTitle = DOCUMENT_TYPE_LABELS[doc.type].toUpperCase();
  const dueLabel = doc.type === 'ponuda' ? 'Ponudba velja do:' : 'Rok plačila:';
  const issuePlace = doc.issuePlace || company.issuePlace || company.city;

  const headerLeftStack: Content[] = [];
  if (company.logoDataUrl) {
    headerLeftStack.push({
      image: company.logoDataUrl,
      fit: [130, 48],
      margin: [0, 0, 0, 8],
    });
  }

  const taxAndRegParts: string[] = [formatCompanyTaxLabel(company.taxId, company.inVatSystem)];
  if (company.registrationNumber) {
    taxAndRegParts.push(`Matična št.: ${company.registrationNumber}`);
  }
  if (company.email) {
    taxAndRegParts.push(company.email);
  }
  if (company.phone) {
    taxAndRegParts.push(company.phone);
  }

  headerLeftStack.push(
    { text: company.name, fontSize: 12.5, bold: true, color: '#0F172A', margin: [0, 0, 0, 2] },
    {
      text: `${company.address}, ${company.postalCode} ${company.city}${company.country ? `, ${company.country}` : ''}`,
      fontSize: 9,
      color: '#475569',
    },
    {
      text: taxAndRegParts.join('   |   '),
      fontSize: 8.5,
      color: '#475569',
      margin: [0, 2, 0, 0],
    },
  );

  if (company.businessRegisterNote) {
    headerLeftStack.push({
      text: company.businessRegisterNote,
      fontSize: 8,
      color: '#64748B',
      margin: [0, 1.5, 0, 0],
    });
  }

  headerLeftStack.push({
    text: `TRR / IBAN: ${company.iban || '—'}${company.bankName ? ` (${company.bankName})` : ''}${company.swift ? ` · BIC: ${company.swift}` : ''}`,
    fontSize: 8.5,
    color: '#334155',
    margin: [0, 2, 0, 0],
  });

  const metaRows: TableCell[][] = [
    [
      { text: 'Kraj in datum izdaje:', fontSize: 8.5, color: '#64748B', border: [false, false, false, false] },
      {
        text: `${issuePlace ? `${issuePlace}, ` : ''}${formatSIDate(doc.issueDate)}`,
        fontSize: 8.5,
        bold: true,
        alignment: 'right',
        border: [false, false, false, false],
      },
    ],
    [
      { text: dueLabel, fontSize: 8.5, color: '#64748B', border: [false, false, false, false] },
      { text: formatSIDate(doc.dueDate), fontSize: 8.5, bold: true, alignment: 'right', border: [false, false, false, false] },
    ],
  ];

  if (doc.type === 'racun' && doc.deliveryDate) {
    metaRows.push([
      { text: 'Datum opravljene storitve:', fontSize: 8.5, color: '#64748B', border: [false, false, false, false] },
      { text: formatSIDate(doc.deliveryDate), fontSize: 8.5, bold: true, alignment: 'right', border: [false, false, false, false] },
    ]);
  }

  metaRows.push([
    { text: 'Način plačila:', fontSize: 8.5, color: '#64748B', border: [false, false, false, false] },
    {
      text: PAYMENT_METHOD_LABELS[doc.paymentMethod],
      fontSize: 8.5,
      bold: true,
      alignment: 'right',
      border: [false, false, false, false],
    },
  ]);

  if (doc.relatedDocNumber) {
    metaRows.push([
      { text: 'Na podlagi:', fontSize: 8.5, color: '#64748B', border: [false, false, false, false] },
      { text: doc.relatedDocNumber, fontSize: 8.5, bold: true, alignment: 'right', border: [false, false, false, false] },
    ]);
  }

  const headerRow: TableCell[] = [
    { text: 'Zap.', style: 'th', alignment: 'center' },
    { text: 'Naziv in opis storitve / blaga', style: 'th', alignment: 'left' },
    { text: 'EM', style: 'th', alignment: 'center' },
    { text: 'Kol.', style: 'th', alignment: 'right' },
    { text: 'Cena', style: 'th', alignment: 'right' },
    { text: 'Popust', style: 'th', alignment: 'right' },
  ];
  if (company.inVatSystem) {
    headerRow.push({ text: 'DDV', style: 'th', alignment: 'right' });
  }
  headerRow.push({ text: 'Znesek', style: 'th', alignment: 'right' });

  const itemRows: TableCell[][] = [headerRow];

  doc.items.forEach((item, idx) => {
    const line = calculateLineItemTotals(item, company.inVatSystem);
    const nameBlock: Content = item.description
      ? {
          stack: [
            { text: item.name, fontSize: 9, bold: true, color: '#0F172A' },
            { text: item.description, fontSize: 8, color: '#64748B', margin: [0, 1.5, 0, 0] },
          ],
        }
      : { text: item.name, fontSize: 9, bold: true, color: '#0F172A' };

    const row: TableCell[] = [
      { text: `${idx + 1}.`, fontSize: 8.5, color: '#64748B', alignment: 'center' },
      nameBlock,
      { text: item.unit, fontSize: 8.5, color: '#475569', alignment: 'center' },
      { text: formatNumberSI(item.quantity, 2), fontSize: 8.5, alignment: 'right' },
      { text: formatEUR(item.unitPrice), fontSize: 8.5, alignment: 'right' },
      {
        text: item.discountPercent > 0 ? `${formatNumberSI(item.discountPercent, 0)} %` : '—',
        fontSize: 8.5,
        color: item.discountPercent > 0 ? '#0F172A' : '#94A3B8',
        alignment: 'right',
      },
    ];

    if (company.inVatSystem) {
      const rateDecimals = line.effectiveTaxRate % 1 === 0 ? 0 : 1;
      row.push({
        text: `${formatNumberSI(line.effectiveTaxRate, rateDecimals)} %`,
        fontSize: 8.5,
        color: '#475569',
        alignment: 'right',
      });
    }

    row.push({ text: formatEUR(line.netTotal), fontSize: 8.5, bold: true, alignment: 'right' });
    itemRows.push(row);
  });

  const recapRows: TableCell[][] = [];

  if (totals.discountTotal > 0) {
    recapRows.push([
      { text: 'Odobreni popust:', fontSize: 9, color: '#475569', border: [false, false, false, false] },
      { text: `- ${formatEUR(totals.discountTotal)}`, fontSize: 9, color: '#475569', alignment: 'right', border: [false, false, false, false] },
    ]);
  }

  if (company.inVatSystem) {
    recapRows.push([
      { text: 'Osnova brez DDV:', fontSize: 9, color: '#475569', border: [false, false, false, false] },
      { text: formatEUR(totals.netSubtotal), fontSize: 9, bold: true, alignment: 'right', border: [false, false, false, false] },
    ]);
    for (const taxRow of totals.taxBreakdown) {
      const rateLabel = formatNumberSI(taxRow.rate, taxRow.rate % 1 === 0 ? 0 : 1);
      recapRows.push([
        {
          text: `DDV ${rateLabel} % (osnova ${formatEUR(taxRow.base)}):`,
          fontSize: 9,
          color: '#475569',
          border: [false, false, false, false],
        },
        {
          text: formatEUR(taxRow.tax),
          fontSize: 9,
          alignment: 'right',
          border: [false, false, false, false],
        },
      ]);
    }
  } else {
    recapRows.push(
      [
        { text: 'Skupaj vrednost storitev / blaga:', fontSize: 9, color: '#475569', border: [false, false, false, false] },
        { text: formatEUR(totals.netSubtotal), fontSize: 9, bold: true, alignment: 'right', border: [false, false, false, false] },
      ],
      [
        { text: 'DDV (ni obračunan):', fontSize: 9, color: '#475569', border: [false, false, false, false] },
        { text: formatEUR(0), fontSize: 9, alignment: 'right', border: [false, false, false, false] },
      ],
    );
  }

  recapRows.push([
    {
      text: 'SKUPAJ ZA PLAČILO:',
      fontSize: 10.5,
      bold: true,
      color: '#0067C0',
      margin: [0, 6, 0, 0],
      border: [false, true, false, false],
      borderColor: ['', '#CBD5E1', '', ''],
    },
    {
      text: formatEUR(totals.grandTotal),
      fontSize: 11.5,
      bold: true,
      color: '#0F172A',
      alignment: 'right',
      margin: [0, 6, 0, 0],
      border: [false, true, false, false],
      borderColor: ['', '#CBD5E1', '', ''],
    },
  ]);

  return {
    pageSize: 'A4',
    pageMargins: [38, 36, 38, 44],
    defaultStyle: {
      font: 'Roboto',
      color: '#0F172A',
    },
    styles: {
      th: {
        fontSize: 8,
        bold: true,
        color: '#475569',
        fillColor: '#F8FAFC',
        margin: [0, 4, 0, 4],
      },
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `${company.name}  ·  ${company.web || company.email}`,
          fontSize: 7.5,
          color: '#94A3B8',
          margin: [38, 0, 0, 0],
        },
        {
          text: `Stran ${currentPage} od ${pageCount}`,
          fontSize: 7.5,
          color: '#94A3B8',
          alignment: 'right',
          margin: [0, 0, 38, 0],
        },
      ],
    }),
    content: buildContentBlocks(
      headerLeftStack,
      typeTitle,
      doc,
      company,
      metaRows,
      itemRows,
      recapRows,
      totals.grandTotal,
    ),
  };
}

function buildContentBlocks(
  headerLeftStack: Content[],
  typeTitle: string,
  doc: BillingDocument,
  company: CompanyProfile,
  metaRows: TableCell[][],
  itemRows: TableCell[][],
  recapRows: TableCell[][],
  grandTotal: number,
): Content[] {
  const clientStack: Content[] = [
    { text: 'KUPEC / PREJEMNIK', fontSize: 7.5, bold: true, color: '#64748B', margin: [0, 0, 0, 4] },
    { text: doc.clientSnapshot.name, fontSize: 11, bold: true, color: '#0F172A' },
    {
      text: `${doc.clientSnapshot.address}${doc.clientSnapshot.address ? ', ' : ''}${doc.clientSnapshot.postalCode} ${doc.clientSnapshot.city}`,
      fontSize: 9,
      color: '#334155',
      margin: [0, 2, 0, 0],
    },
  ];
  if (doc.clientSnapshot.taxId) {
    clientStack.push({
      text: formatCompanyTaxLabel(doc.clientSnapshot.taxId, Boolean(doc.clientSnapshot.isVatPayer)),
      fontSize: 9,
      color: '#334155',
      margin: [0, 2, 0, 0],
    });
  }
  if (doc.clientSnapshot.email) {
    clientStack.push({ text: doc.clientSnapshot.email, fontSize: 8.5, color: '#64748B', margin: [0, 2, 0, 0] });
  }

  const fullReference = formatUpnReference(
    doc.referenceModel || 'SI00',
    doc.referenceNumber || doc.number,
  );
  const purposeCode = (doc.purposeCode || company.defaultPurposeCode || 'GDSV').toUpperCase();

  const paymentStack: Content[] = [
    {
      text: 'PODATKI ZA PLAČILO',
      fontSize: 7.5,
      bold: true,
      color: '#64748B',
      margin: [0, 0, 0, 4],
    },
    {
      text: `IBAN: ${company.iban || '—'}`,
      fontSize: 9,
      bold: true,
      color: '#0F172A',
    },
    {
      text: `Sklic: ${fullReference}   ·   Koda namena: ${purposeCode}`,
      fontSize: 8.5,
      color: '#334155',
      margin: [0, 2, 0, 0],
    },
    {
      text: `Namen plačila: ${DOCUMENT_TYPE_LABELS[doc.type]} ${doc.number}`,
      fontSize: 8.5,
      color: '#334155',
      margin: [0, 2, 0, 0],
    },
  ];

  if (!company.inVatSystem) {
    paymentStack.push({
      text: NON_VAT_LEGAL_CLAUSE,
      fontSize: 8,
      italics: true,
      color: '#475569',
      margin: [0, 8, 0, 0],
    });
  }

  if (doc.type === 'racun' && doc.paymentMethod !== 'transakcijski') {
    paymentStack.push({
      text: CASH_FISCAL_NOTE,
      fontSize: 7.5,
      color: '#92400E',
      margin: [0, 4, 0, 0],
    });
  }

  const tableWidths = company.inVatSystem
    ? [24, '*', 28, 36, 56, 36, 32, 66]
    : [24, '*', 28, 40, 60, 38, 68];

  const blocks: Content[] = [
    {
      columns: [
        { width: '*', stack: headerLeftStack },
        {
          width: 195,
          stack: [
            {
              text: `${typeTitle} št.`,
              fontSize: 9,
              bold: true,
              color: '#0067C0',
              alignment: 'right',
            },
            {
              text: doc.number,
              fontSize: 16,
              bold: true,
              color: '#0F172A',
              alignment: 'right',
              margin: [0, 2, 0, 0],
            },
          ],
        },
      ],
      margin: [0, 0, 0, 18],
    },
    {
      canvas: [{ type: 'line', x1: 0, y1: 0, x2: 519, y2: 0, lineWidth: 1, lineColor: '#E2E8F0' }],
      margin: [0, 0, 0, 16],
    },
    {
      columns: [
        { width: '*', stack: clientStack },
        {
          width: 235,
          table: {
            widths: ['*', 'auto'],
            body: metaRows,
          },
          layout: {
            paddingTop: () => 2,
            paddingBottom: () => 2,
            paddingLeft: () => 0,
            paddingRight: () => 0,
          },
        },
      ],
      margin: [0, 0, 0, 18],
    },
    {
      table: {
        headerRows: 1,
        widths: tableWidths,
        body: itemRows,
      },
      layout: {
        hLineWidth: (i: number, node: { table: { body: unknown[] } }) =>
          i === 0 || i === 1 || i === node.table.body.length ? 0.8 : 0.4,
        vLineWidth: () => 0,
        hLineColor: (i: number) => (i <= 1 ? '#CBD5E1' : '#E2E8F0'),
        paddingTop: () => 6,
        paddingBottom: () => 6,
        paddingLeft: () => 4,
        paddingRight: () => 4,
      },
      margin: [0, 0, 0, 16],
    },
    {
      columns: [
        { width: '*', stack: paymentStack },
        {
          width: 245,
          table: {
            widths: ['*', 'auto'],
            body: recapRows,
          },
          layout: {
            paddingTop: () => 3,
            paddingBottom: () => 3,
            paddingLeft: () => 0,
            paddingRight: () => 0,
          },
        },
      ],
      margin: [0, 0, 0, 16],
    },
  ];

  if (shouldIncludeUpnQr(doc, company)) {
    const upnPayload = buildUpnQrPayload(doc, company);
    blocks.push({
      table: {
        widths: [94, '*'],
        body: [
          [
            {
              qr: upnPayload,
              fit: 86,
              eccLevel: 'M',
              foreground: '#0F172A',
              background: '#FFFFFF',
              margin: [4, 4, 4, 4],
            },
            {
              stack: [
                {
                  text: 'UPN QR KODA ZA HITRO PLAČILO',
                  fontSize: 8.5,
                  bold: true,
                  color: '#0067C0',
                  margin: [0, 2, 0, 4],
                },
                {
                  text: `Prejemnik: ${company.name}`,
                  fontSize: 8.5,
                  bold: true,
                  color: '#0F172A',
                },
                {
                  text: `TRR / IBAN: ${company.iban}`,
                  fontSize: 8.5,
                  color: '#334155',
                  margin: [0, 2, 0, 0],
                },
                {
                  text: `Sklic: ${fullReference}   |   Koda namena: ${purposeCode}`,
                  fontSize: 8.5,
                  color: '#334155',
                  margin: [0, 2, 0, 0],
                },
                {
                  text: `Znesek za plačilo: ${formatEUR(grandTotal)}   |   Rok plačila: ${formatSIDate(doc.dueDate)}`,
                  fontSize: 8.5,
                  bold: true,
                  color: '#0F172A',
                  margin: [0, 3, 0, 0],
                },
                {
                  text: 'Skenirajte kodo UPN QR v svoji mobilni banki za samodejni izpolnjen plačilni nalog.',
                  fontSize: 7.5,
                  color: '#64748B',
                  margin: [0, 4, 0, 0],
                },
              ],
              margin: [6, 4, 4, 4],
            },
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.8,
        vLineWidth: () => 0.8,
        hLineColor: () => '#CBD5E1',
        vLineColor: () => '#CBD5E1',
        fillColor: () => '#F8FAFC',
      },
      margin: [0, 0, 0, 16],
    });
  }

  if (doc.note) {
    blocks.push(
      {
        text: 'OPOMBA',
        fontSize: 7.5,
        bold: true,
        color: '#64748B',
        margin: [0, 0, 0, 3],
      },
      {
        text: doc.note,
        fontSize: 8.5,
        color: '#475569',
        margin: [0, 0, 0, 16],
      },
    );
  }

  blocks.push({
    columns: [
      {
        width: '*',
        text: company.operatorName ? `Dokument pripravil: ${company.operatorName}` : '',
        fontSize: 8.5,
        color: '#64748B',
      },
      {
        width: 'auto',
        text: company.defaultFooterNote || '',
        fontSize: 8,
        italics: true,
        color: '#64748B',
        alignment: 'right',
      },
    ],
    margin: [0, 8, 0, 0],
  });

  return blocks;
}

export function exportDocumentToPdf(doc: BillingDocument, company: CompanyProfile): string {
  ensurePdfMakeFonts();
  const fileName = buildPdfFileName(doc);
  const definition = buildPdfDocumentDefinition(doc, company);
  pdfMake.createPdf(definition).download(fileName);
  return fileName;
}
