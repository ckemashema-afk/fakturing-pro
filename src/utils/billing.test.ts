import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDocumentTotals,
  calculateLineItemTotals,
  computeDashboardMetrics,
  convertDocumentToType,
  filterDocuments,
  formatCompanyTaxLabel,
  formatEUR,
  formatSIDate,
  generateNextDocumentNumber,
  validateDocumentForSave,
  validateSlovenianTaxId,
} from './billing';
import { buildUpnQrPayload, shouldIncludeUpnQr } from './upnQr';
import type { BillingDocument, CompanyProfile, LineItem } from '../types/billing';

const SAMPLE_COMPANY: CompanyProfile = {
  legalForm: 'sp',
  name: 'Luka Kovač s.p.',
  taxId: '48291030',
  registrationNumber: '9182736000',
  businessRegisterNote: 'PRS AJPES Ljubljana',
  address: 'Slovenska cesta 54',
  city: 'Ljubljana',
  postalCode: '1000',
  country: 'Slovenija',
  issuePlace: 'Ljubljana',
  iban: 'SI56 0201 0026 1234 567',
  bankName: 'NLB d.d.',
  email: 'racuni@kovac-sp.si',
  phone: '+386 41 555 210',
  inVatSystem: false,
  defaultVatRate: 22,
  defaultPaymentDays: 8,
  defaultPurposeCode: 'GDSV',
  defaultPaymentNote: '',
  defaultFooterNote: '',
  operatorName: 'Luka Kovač',
  autoExportPdfOnSave: false,
  prefixes: { ponuda: 'PON', predracun: 'PRE', racun: 'RAC' },
};

test('calculateLineItemTotals handles discount and 22% DDV when VAT registered', () => {
  const item: LineItem = {
    id: '1',
    name: 'Svetovanje',
    unit: 'ura',
    quantity: 10,
    unitPrice: 50,
    discountPercent: 10,
    taxRate: 22,
  };

  const result = calculateLineItemTotals(item, true);
  assert.equal(result.grossBeforeDiscount, 500);
  assert.equal(result.discountAmount, 50);
  assert.equal(result.netTotal, 450);
  assert.equal(result.taxAmount, 99);
  assert.equal(result.grossTotal, 549);
});

test('calculateLineItemTotals zeroes DDV for s.p. mali davčni zavezanec (94. člen ZDDV-1)', () => {
  const item: LineItem = {
    id: '2',
    name: 'Oblikovanje',
    unit: 'kos',
    quantity: 2,
    unitPrice: 150,
    discountPercent: 0,
    taxRate: 22,
  };

  const result = calculateLineItemTotals(item, false);
  assert.equal(result.effectiveTaxRate, 0);
  assert.equal(result.taxAmount, 0);
  assert.equal(result.grossTotal, 300);
  assert.equal(formatCompanyTaxLabel('48291030', false), 'Davčna št.: 48291030');
  assert.equal(formatCompanyTaxLabel('48291030', true), 'ID za DDV: SI48291030');
});

test('calculateDocumentTotals groups Slovenian DDV rates (22% and 9.5%)', () => {
  const items: LineItem[] = [
    { id: '1', name: 'A', unit: 'kos', quantity: 1, unitPrice: 100, discountPercent: 0, taxRate: 22 },
    { id: '2', name: 'B', unit: 'kos', quantity: 2, unitPrice: 100, discountPercent: 0, taxRate: 9.5 },
  ];

  const totals = calculateDocumentTotals(items, true);
  assert.equal(totals.netSubtotal, 300);
  assert.equal(totals.taxTotal, 41); // 22 + 19
  assert.equal(totals.grandTotal, 341);
  assert.deepEqual(totals.taxBreakdown, [
    { rate: 22, base: 100, tax: 22 },
    { rate: 9.5, base: 200, tax: 19 },
  ]);
});

test('validateSlovenianTaxId verifies 8-digit modulo 11 check digit and optional SI prefix', () => {
  assert.equal(validateSlovenianTaxId('12345679'), true);
  assert.equal(validateSlovenianTaxId('SI12345679'), true);
  assert.equal(validateSlovenianTaxId('48291030'), true);
  assert.equal(validateSlovenianTaxId('19283741'), true);
  assert.equal(validateSlovenianTaxId('12345678'), false);
  assert.equal(validateSlovenianTaxId('12345'), false);
});

test('buildUpnQrPayload generates valid 20-line ZBS UPNQR string with checksum for racun and predracun', () => {
  const racun: BillingDocument = {
    id: 'r1',
    type: 'racun',
    number: 'RAC-2026-001',
    status: 'poslano',
    issueDate: '2026-12-02',
    dueDate: '2026-12-10',
    deliveryDate: '2026-12-02',
    issuePlace: 'Ljubljana',
    paymentMethod: 'transakcijski',
    purposeCode: 'GDSV',
    referenceModel: 'SI00',
    referenceNumber: '2026-001',
    clientSnapshot: {
      name: 'Triglav Turizem d.o.o.',
      taxId: '19283741',
      address: 'Cesta svobode 12',
      city: 'Bled',
      postalCode: '4260',
      country: 'Slovenija',
      email: 'info@triglav.si',
    },
    items: [
      { id: 'i1', name: 'Izdelava spletne strani', unit: 'kos', quantity: 1, unitPrice: 81.05, discountPercent: 0, taxRate: 22 },
    ],
    note: '',
    createdAt: '',
    updatedAt: '',
  };

  assert.equal(shouldIncludeUpnQr(racun, SAMPLE_COMPANY), true);
  assert.equal(shouldIncludeUpnQr({ ...racun, type: 'predracun' }, SAMPLE_COMPANY), true);
  assert.equal(shouldIncludeUpnQr({ ...racun, type: 'ponuda' }, SAMPLE_COMPANY), false);

  const payload = buildUpnQrPayload(racun, SAMPLE_COMPANY);
  const lines = payload.split('\n');
  // 20 lines + trailing empty string after final \n
  assert.equal(lines.length, 21);
  assert.equal(lines[0], 'UPNQR');
  assert.equal(lines[8], '00000008105');
  assert.equal(lines[11], 'GDSV');
  assert.equal(lines[12], 'Plačilo računa RAC-2026-001');
  assert.equal(lines[13], '10.12.2026');
  assert.equal(lines[14], 'SI56020100261234567');
  assert.equal(lines[15], 'SI002026-001');
  assert.equal(lines[16], 'Luka Kovač s.p.');

  const expectedChecksum = lines.slice(0, 19).reduce((sum, line) => sum + line.length, 0) + 19;
  assert.equal(lines[19], String(expectedChecksum).padStart(3, '0'));
});

test('generateNextDocumentNumber and convertDocumentToType follow Slovenian sequence and format', () => {
  const source: BillingDocument = {
    id: 'src1',
    type: 'ponuda',
    number: 'PON-2026-002',
    status: 'prihvaceno',
    issueDate: '2026-11-20',
    dueDate: '2026-12-05',
    issuePlace: 'Ljubljana',
    paymentMethod: 'transakcijski',
    purposeCode: 'GDSV',
    referenceModel: 'SI00',
    referenceNumber: '2026-002',
    clientSnapshot: { name: 'Kupec d.o.o.', taxId: '19283741', address: 'Ulica 1', city: 'Bled', postalCode: '4260', country: 'SI', email: '' },
    items: [{ id: 'i1', name: 'Storitev', unit: 'kos', quantity: 1, unitPrice: 200, discountPercent: 0, taxRate: 22 }],
    note: '',
    createdAt: '',
    updatedAt: '',
  };

  assert.equal(
    generateNextDocumentNumber('ponuda', [source], SAMPLE_COMPANY.prefixes, 2026),
    'PON-2026-003',
  );

  const converted = convertDocumentToType(source, 'racun', 'RAC-2026-001', '2026-12-02', 8);
  assert.equal(converted.type, 'racun');
  assert.equal(converted.number, 'RAC-2026-001');
  assert.equal(converted.referenceNumber, '2026-001');
  assert.equal(converted.deliveryDate, '2026-12-02');
  assert.equal(converted.relatedDocNumber, 'Ponudba PON-2026-002');
});

test('formatEUR, formatSIDate, filterDocuments, computeDashboardMetrics, and validateDocumentForSave work cleanly', () => {
  assert.equal(formatEUR(1250.5), '1.250,50 €');
  assert.equal(formatSIDate('2026-12-02'), '02.12.2026');

  const doc: BillingDocument = {
    id: '1',
    type: 'racun',
    number: 'RAC-2026-001',
    status: 'placeno',
    issueDate: '2026-12-01',
    dueDate: '2026-12-09',
    deliveryDate: '2026-12-01',
    issuePlace: 'Ljubljana',
    paymentMethod: 'transakcijski',
    purposeCode: 'GDSV',
    referenceModel: 'SI00',
    referenceNumber: '2026-001',
    clientSnapshot: { name: 'Alpska d.o.o.', taxId: '73910481', address: '', city: 'Ljubljana', postalCode: '1000', country: 'SI', email: '' },
    items: [{ id: 'a', name: 'X', unit: 'kos', quantity: 1, unitPrice: 100, discountPercent: 0, taxRate: 22 }],
    note: '',
    createdAt: '',
    updatedAt: '',
  };

  const metrics = computeDashboardMetrics([doc], false);
  assert.equal(metrics.paidTotal, 100);
  assert.equal(filterDocuments([doc], { type: 'racun', status: 'all', query: 'alpska' }).length, 1);

  const invalid = validateDocumentForSave({
    ...doc,
    number: '',
    deliveryDate: '',
    clientSnapshot: { ...doc.clientSnapshot, taxId: '11111111' },
  });
  assert.ok(invalid.length >= 3);
});
