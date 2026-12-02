import type {
  BillingDocument,
  CompanyProfile,
  DocumentStatus,
  DocumentType,
  LegalForm,
  LineItem,
  PaymentMethod,
} from '../types/billing';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  ponuda: 'Ponudba',
  predracun: 'Predračun',
  racun: 'Račun',
};

export const DOCUMENT_TYPE_PLURAL: Record<DocumentType, string> = {
  ponuda: 'Ponudbe',
  predracun: 'Predračuni',
  racun: 'Računi',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  nacrt: 'Osnutek',
  poslano: 'Poslano',
  prihvaceno: 'Potrjeno',
  placeno: 'Plačano',
  isteklo: 'Zapadlo',
  stornirano: 'Stornirano',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  transakcijski: 'Nakazilo na TRR (UPN)',
  gotovina: 'Gotovina',
  kartica: 'Plačilna kartica',
};

export const LEGAL_FORM_LABELS: Record<LegalForm, string> = {
  sp: 'Samostojni podjetnik (s.p.)',
  doo: 'Družba z omejeno odgovornostjo (d.o.o.)',
  drugo: 'Druga pravna oblika',
};

export const NON_VAT_LEGAL_CLAUSE =
  'DDV ni obračunan na podlagi 1. odstavka 94. člena Zakona o davku na dodano vrednost (ZDDV-1).';

export const CASH_FISCAL_NOTE =
  'Za gotovinska ali kartična plačila je po ZDavPR potrebna davčna potrditev računa (ZOI/EOR).';

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function clampDiscount(discountPercent: number): number {
  if (!Number.isFinite(discountPercent)) return 0;
  return Math.min(100, Math.max(0, discountPercent));
}

export interface LineItemTotals {
  grossBeforeDiscount: number;
  discountAmount: number;
  netTotal: number;
  effectiveTaxRate: number;
  taxAmount: number;
  grossTotal: number;
}

export function calculateLineItemTotals(item: LineItem, inVatSystem: boolean): LineItemTotals {
  const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
  const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
  const discount = clampDiscount(item.discountPercent);

  const grossBeforeDiscount = roundCurrency(qty * price);
  const discountAmount = roundCurrency(grossBeforeDiscount * (discount / 100));
  const netTotal = roundCurrency(grossBeforeDiscount - discountAmount);
  const effectiveTaxRate = inVatSystem ? item.taxRate : 0;
  const taxAmount = roundCurrency(netTotal * (effectiveTaxRate / 100));
  const grossTotal = roundCurrency(netTotal + taxAmount);

  return {
    grossBeforeDiscount,
    discountAmount,
    netTotal,
    effectiveTaxRate,
    taxAmount,
    grossTotal,
  };
}

export interface TaxBreakdownRow {
  rate: number;
  base: number;
  tax: number;
}

export interface DocumentTotals {
  grossBeforeDiscountTotal: number;
  discountTotal: number;
  netSubtotal: number;
  taxBreakdown: TaxBreakdownRow[];
  taxTotal: number;
  grandTotal: number;
}

export function calculateDocumentTotals(items: LineItem[], inVatSystem: boolean): DocumentTotals {
  let grossBeforeDiscountTotal = 0;
  let discountTotal = 0;
  let netSubtotal = 0;
  let taxTotal = 0;
  const taxMap = new Map<number, { base: number; tax: number }>();

  for (const item of items) {
    const line = calculateLineItemTotals(item, inVatSystem);
    grossBeforeDiscountTotal = roundCurrency(grossBeforeDiscountTotal + line.grossBeforeDiscount);
    discountTotal = roundCurrency(discountTotal + line.discountAmount);
    netSubtotal = roundCurrency(netSubtotal + line.netTotal);
    taxTotal = roundCurrency(taxTotal + line.taxAmount);

    const existing = taxMap.get(line.effectiveTaxRate) ?? { base: 0, tax: 0 };
    taxMap.set(line.effectiveTaxRate, {
      base: roundCurrency(existing.base + line.netTotal),
      tax: roundCurrency(existing.tax + line.taxAmount),
    });
  }

  const taxBreakdown: TaxBreakdownRow[] = Array.from(taxMap.entries())
    .map(([rate, values]) => ({ rate, base: values.base, tax: values.tax }))
    .sort((a, b) => b.rate - a.rate);

  return {
    grossBeforeDiscountTotal,
    discountTotal,
    netSubtotal,
    taxBreakdown,
    taxTotal,
    grandTotal: roundCurrency(netSubtotal + taxTotal),
  };
}

/**
 * Validates Slovenian Tax Number (Davčna številka) using Modulo 11 with weights 8..2.
 * Accepts either 8 digits (e.g. "48291030") or SI-prefixed VAT ID (e.g. "SI48291030").
 */
export function validateSlovenianTaxId(rawTaxId: string): boolean {
  const cleaned = rawTaxId.trim().toUpperCase().replace(/^SI/, '');
  if (!/^\d{8}$/.test(cleaned)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 7; i++) {
    sum += Number(cleaned[i]) * (8 - i);
  }

  let check = 11 - (sum % 11);
  if (check === 10 || check === 11) {
    check = 0;
  }

  return check === Number(cleaned[7]);
}

export function formatCompanyTaxLabel(taxId: string, inVatSystem: boolean): string {
  const cleaned = taxId.trim().toUpperCase().replace(/^SI/, '');
  if (!cleaned) return '—';
  return inVatSystem ? `ID za DDV: SI${cleaned}` : `Davčna št.: ${cleaned}`;
}

export function generateNextDocumentNumber(
  type: DocumentType,
  docs: BillingDocument[],
  prefixes: CompanyProfile['prefixes'],
  year: number = new Date().getFullYear(),
): string {
  const prefix = (prefixes[type] || type.slice(0, 3).toUpperCase()).trim();
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escapedPrefix}-${year}-(\\d+)$`);

  let maxSeq = 0;
  for (const doc of docs) {
    if (doc.type !== type) continue;
    const match = doc.number.match(pattern);
    if (match) {
      const seq = Number.parseInt(match[1], 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}-${year}-${nextSeq}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().slice(0, 10);
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatEUR(amount: number): string {
  const rounded = roundCurrency(amount);
  const abs = Math.abs(rounded);
  const [intPart, decPart] = abs.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${formattedInt},${decPart} €`;
}

export function formatNumberSI(value: number, decimals: number = 2): string {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  const [intPart, decPart] = Math.abs(rounded).toFixed(decimals).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = rounded < 0 ? '-' : '';
  return decimals > 0 ? `${sign}${formattedInt},${decPart}` : `${sign}${formattedInt}`;
}

export function formatSIDate(isoDate: string | undefined): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}.${match[2]}.${match[1]}`;
}

export function createId(prefix: string = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function convertDocumentToType(
  source: BillingDocument,
  targetType: DocumentType,
  nextNumber: string,
  todayIso: string,
  dueDays: number = 8,
): BillingDocument {
  const nowIso = new Date().toISOString();
  const sourceLabel = DOCUMENT_TYPE_LABELS[source.type];
  return {
    ...source,
    id: createId('doc'),
    type: targetType,
    number: nextNumber,
    status: 'nacrt',
    issueDate: todayIso,
    dueDate: addDaysIso(todayIso, dueDays),
    deliveryDate: targetType === 'racun' ? todayIso : source.deliveryDate,
    referenceModel: source.referenceModel || 'SI00',
    referenceNumber: nextNumber.replace(/^[A-Z]+-/, ''),
    relatedDocNumber: `${sourceLabel} ${source.number}`,
    items: source.items.map((item) => ({
      ...item,
      id: createId('item'),
    })),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export interface DocumentFilter {
  type: DocumentType | 'all';
  status: DocumentStatus | 'all';
  query: string;
}

export function filterDocuments(docs: BillingDocument[], filter: DocumentFilter): BillingDocument[] {
  const q = filter.query.trim().toLowerCase();
  return docs
    .filter((doc) => {
      if (filter.type !== 'all' && doc.type !== filter.type) return false;
      if (filter.status !== 'all' && doc.status !== filter.status) return false;
      if (!q) return true;
      const haystacks = [
        doc.number,
        doc.clientSnapshot.name,
        doc.clientSnapshot.taxId,
        doc.clientSnapshot.city,
        doc.note,
        doc.relatedDocNumber ?? '',
      ];
      return haystacks.some((h) => h.toLowerCase().includes(q));
    })
    .sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.number.localeCompare(a.number));
}

export interface DashboardMetrics {
  totalInvoiced: number;
  paidTotal: number;
  awaitingPayment: number;
  openOffersTotal: number;
  counts: Record<DocumentType | 'all', number>;
}

export function computeDashboardMetrics(
  docs: BillingDocument[],
  inVatSystem: boolean,
): DashboardMetrics {
  let totalInvoiced = 0;
  let paidTotal = 0;
  let awaitingPayment = 0;
  let openOffersTotal = 0;

  const counts: Record<DocumentType | 'all', number> = {
    all: docs.length,
    ponuda: 0,
    predracun: 0,
    racun: 0,
  };

  for (const doc of docs) {
    counts[doc.type] += 1;
    if (doc.status === 'stornirano') continue;

    const { grandTotal } = calculateDocumentTotals(doc.items, inVatSystem);

    if (doc.type === 'racun') {
      totalInvoiced = roundCurrency(totalInvoiced + grandTotal);
      if (doc.status === 'placeno') {
        paidTotal = roundCurrency(paidTotal + grandTotal);
      } else if (doc.status === 'poslano' || doc.status === 'isteklo') {
        awaitingPayment = roundCurrency(awaitingPayment + grandTotal);
      }
    } else if (doc.type === 'predracun' && (doc.status === 'poslano' || doc.status === 'prihvaceno')) {
      awaitingPayment = roundCurrency(awaitingPayment + grandTotal);
    } else if (doc.type === 'ponuda' && (doc.status === 'poslano' || doc.status === 'prihvaceno')) {
      openOffersTotal = roundCurrency(openOffersTotal + grandTotal);
    }
  }

  return {
    totalInvoiced,
    paidTotal,
    awaitingPayment,
    openOffersTotal,
    counts,
  };
}

export function validateDocumentForSave(doc: BillingDocument): string[] {
  const errors: string[] = [];
  if (!doc.number.trim()) {
    errors.push('Številka dokumenta je obvezna.');
  }
  if (!doc.clientSnapshot.name.trim()) {
    errors.push('Naziv kupca je obvezen.');
  }
  if (doc.clientSnapshot.taxId.trim() && !validateSlovenianTaxId(doc.clientSnapshot.taxId)) {
    errors.push('Davčna številka kupca ni veljavna (zahteva se 8 veljavnih števk).');
  }
  if (!doc.issueDate) {
    errors.push('Datum izdaje je obvezen.');
  }
  if (!doc.dueDate) {
    errors.push('Rok plačila / veljavnosti je obvezen.');
  }
  if (doc.type === 'racun' && !doc.deliveryDate) {
    errors.push('Datum opravljene storitve oziroma dobave je obvezen za račun.');
  }
  if (doc.items.length === 0) {
    errors.push('Dokument mora vsebovati vsaj eno postavko.');
  } else {
    const emptyName = doc.items.some((i) => !i.name.trim());
    if (emptyName) {
      errors.push('Vsaka postavka mora imeti naziv.');
    }
    const invalidQty = doc.items.some((i) => !Number.isFinite(i.quantity) || i.quantity <= 0);
    if (invalidQty) {
      errors.push('Količina vsake postavke mora biti večja od 0.');
    }
  }
  return errors;
}
