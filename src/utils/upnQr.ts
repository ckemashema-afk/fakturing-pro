import type { BillingDocument, CompanyProfile } from '../types/billing';
import { calculateDocumentTotals, formatSIDate } from './billing';

function sanitizeLine(value: string, maxLength: number): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength);
}

export function shouldIncludeUpnQr(doc: BillingDocument, company: CompanyProfile): boolean {
  if (doc.type !== 'racun' && doc.type !== 'predracun') {
    return false;
  }
  const cleanIban = company.iban.replace(/\s+/g, '').trim();
  return cleanIban.length >= 15;
}

export function formatUpnReference(model: string, refNumber: string): string {
  const cleanModel = (model || 'SI00').trim().toUpperCase().slice(0, 4);
  const cleanRef = (refNumber || '').replace(/\s+/g, '').slice(0, 22);
  return `${cleanModel}${cleanRef}`.slice(0, 26);
}

/**
 * Builds an official ZBS UPN QR string (19 fields + 20th checksum line).
 * Spec: Združenje bank Slovenije (ZBS) – UPN QR standard.
 */
export function buildUpnQrPayload(doc: BillingDocument, company: CompanyProfile): string {
  const totals = calculateDocumentTotals(doc.items, company.inVatSystem);
  const amountCents = Math.max(0, Math.round(totals.grandTotal * 100));
  const formattedAmount = String(amountCents).padStart(11, '0');

  const payerName = sanitizeLine(doc.clientSnapshot.name, 33);
  const payerStreet = sanitizeLine(doc.clientSnapshot.address, 33);
  const payerCity = sanitizeLine(
    `${doc.clientSnapshot.postalCode} ${doc.clientSnapshot.city}`.trim(),
    33,
  );

  const purposeCode = sanitizeLine((doc.purposeCode || company.defaultPurposeCode || 'GDSV').toUpperCase(), 4) || 'GDSV';
  const docLabel = doc.type === 'predracun' ? 'Plačilo predračuna' : 'Plačilo računa';
  const purposeText = sanitizeLine(`${docLabel} ${doc.number}`, 42);

  const dueDate = doc.dueDate ? formatSIDate(doc.dueDate) : '';
  const recipientIban = company.iban.replace(/\s+/g, '').toUpperCase().slice(0, 34);
  const recipientRef = formatUpnReference(
    doc.referenceModel || 'SI00',
    doc.referenceNumber || doc.number,
  );
  const recipientName = sanitizeLine(company.name, 33);
  const recipientStreet = sanitizeLine(company.address, 33);
  const recipientCity = sanitizeLine(
    `${company.postalCode} ${company.city}`.trim(),
    33,
  );

  const fields: string[] = [
    'UPNQR',          // 1. Vodilni niz
    '',               // 2. IBAN plačnika
    '',               // 3. Polog
    '',               // 4. Dvig
    '',               // 5. Referenca plačnika
    payerName,        // 6. Ime plačnika
    payerStreet,      // 7. Ulica plačnika
    payerCity,        // 8. Kraj plačnika
    formattedAmount,  // 9. Znesek v centih (11 mest)
    '',               // 10. Datum plačila
    '',               // 11. Nujno
    purposeCode,      // 12. Koda namena
    purposeText,      // 13. Namen plačila
    dueDate,          // 14. Rok plačila (DD.MM.YYYY)
    recipientIban,    // 15. IBAN prejemnika
    recipientRef,     // 16. Referenca prejemnika (Model + Sklic)
    recipientName,    // 17. Ime prejemnika
    recipientStreet,  // 18. Ulica prejemnika
    recipientCity,    // 19. Kraj prejemnika
  ];

  // 20. Kontrolna vsota = vsota dolžin vseh 19 polj + 19 znakov za prelome vrstic
  const lengthSum = fields.reduce((acc, field) => acc + field.length, 0) + 19;
  const checksum = String(lengthSum).padStart(3, '0');

  return `${fields.join('\n')}\n${checksum}\n`;
}
