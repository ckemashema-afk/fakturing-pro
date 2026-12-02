import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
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
} from '../utils/billing';
import { buildUpnQrPayload, formatUpnReference, shouldIncludeUpnQr } from '../utils/upnQr';

interface A4PreviewProps {
  doc: BillingDocument;
  company: CompanyProfile;
}

export const A4Preview: React.FC<A4PreviewProps> = ({ doc, company }) => {
  const totals = useMemo(
    () => calculateDocumentTotals(doc.items, company.inVatSystem),
    [doc.items, company.inVatSystem],
  );
  const typeTitle = DOCUMENT_TYPE_LABELS[doc.type].toUpperCase();
  const dueLabel = doc.type === 'ponuda' ? 'Ponudba velja do:' : 'Rok plačila:';
  const issuePlace = doc.issuePlace || company.issuePlace || company.city;
  const includeQr = shouldIncludeUpnQr(doc, company);
  const fullReference = formatUpnReference(
    doc.referenceModel || 'SI00',
    doc.referenceNumber || doc.number,
  );
  const purposeCode = (doc.purposeCode || company.defaultPurposeCode || 'GDSV').toUpperCase();

  const upnPayload = useMemo(() => {
    if (!includeQr) return '';
    return buildUpnQrPayload(doc, company);
  }, [includeQr, doc, company]);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!upnPayload) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(upnPayload, {
      width: 148,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [upnPayload]);

  return (
    <div
      data-testid="a4-preview-sheet"
      className="print-only-sheet bg-white text-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm p-6 text-[11px] leading-relaxed"
    >
      {/* Glava izdajatelja in številka dokumenta */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="min-w-0">
          {company.logoDataUrl && (
            <img
              src={company.logoDataUrl}
              alt={`Logotip ${company.name}`}
              className="max-h-11 max-w-[150px] object-contain mb-2.5"
              referrerPolicy="no-referrer"
            />
          )}
          <h2 className="text-sm font-bold text-slate-900">{company.name || 'Naziv podjetja / s.p.'}</h2>
          <p className="text-slate-600 mt-0.5">
            {company.address}, {company.postalCode} {company.city}
            {company.country ? `, ${company.country}` : ''}
          </p>
          <p className="text-slate-600 font-mono text-[10.5px] tabular-nums mt-0.5">
            {formatCompanyTaxLabel(company.taxId, company.inVatSystem)}
            {company.registrationNumber ? ` · Matična št.: ${company.registrationNumber}` : ''}
            {company.email ? ` · ${company.email}` : ''}
            {company.phone ? ` · ${company.phone}` : ''}
          </p>
          {company.businessRegisterNote && (
            <p className="text-slate-500 text-[10px] mt-0.5">{company.businessRegisterNote}</p>
          )}
          <p className="text-slate-700 font-mono text-[10.5px] tabular-nums mt-0.5">
            TRR / IBAN: {company.iban || '—'}
            {company.bankName ? ` (${company.bankName})` : ''}
            {company.swift ? ` · BIC: ${company.swift}` : ''}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-[10.5px] font-bold tracking-wide text-[#0067C0]">
            {typeTitle} št.
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5 whitespace-nowrap">
            {doc.number || '—'}
          </div>
        </div>
      </div>

      {/* Kupec in metapodatki */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4">
        <div className="min-w-0">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 mb-1">
            KUPEC / PREJEMNIK
          </div>
          <div className="text-[13px] font-bold text-slate-900">
            {doc.clientSnapshot.name || 'Izberite ali vnesite kupca'}
          </div>
          {(doc.clientSnapshot.address || doc.clientSnapshot.city) && (
            <div className="text-slate-700 mt-0.5">
              {doc.clientSnapshot.address}
              {doc.clientSnapshot.address && (doc.clientSnapshot.postalCode || doc.clientSnapshot.city) ? ', ' : ''}
              {doc.clientSnapshot.postalCode} {doc.clientSnapshot.city}
            </div>
          )}
          {doc.clientSnapshot.taxId && (
            <div className="text-slate-700 font-mono text-[10.5px] tabular-nums mt-0.5">
              {formatCompanyTaxLabel(doc.clientSnapshot.taxId, Boolean(doc.clientSnapshot.isVatPayer))}
            </div>
          )}
          {doc.clientSnapshot.email && (
            <div className="text-slate-500 text-[10.5px] mt-0.5">{doc.clientSnapshot.email}</div>
          )}
        </div>

        <div className="space-y-1 sm:text-right text-[11px]">
          <div className="flex sm:justify-end justify-between gap-3">
            <span className="text-slate-500 whitespace-nowrap">Kraj in datum izdaje:</span>
            <span className="font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap">
              {issuePlace ? `${issuePlace}, ` : ''}
              {formatSIDate(doc.issueDate)}
            </span>
          </div>
          <div className="flex sm:justify-end justify-between gap-3">
            <span className="text-slate-500 whitespace-nowrap">{dueLabel}</span>
            <span className="font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap">
              {formatSIDate(doc.dueDate)}
            </span>
          </div>
          {doc.type === 'racun' && doc.deliveryDate && (
            <div className="flex sm:justify-end justify-between gap-3">
              <span className="text-slate-500 whitespace-nowrap">Datum opravljene storitve:</span>
              <span className="font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap">
                {formatSIDate(doc.deliveryDate)}
              </span>
            </div>
          )}
          <div className="flex sm:justify-end justify-between gap-3">
            <span className="text-slate-500 whitespace-nowrap">Način plačila:</span>
            <span className="font-semibold text-slate-900 text-right">{PAYMENT_METHOD_LABELS[doc.paymentMethod]}</span>
          </div>
          {doc.relatedDocNumber && (
            <div className="flex sm:justify-end justify-between gap-3">
              <span className="text-slate-500 whitespace-nowrap">Na podlagi:</span>
              <span className="font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap">
                {doc.relatedDocNumber}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tabela postavk */}
      <div className="border-y border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[10.5px]">
          <thead>
            <tr className="bg-slate-50 text-[9.5px] font-semibold text-slate-500 border-b border-slate-200">
              <th className="py-2 px-1.5 text-center whitespace-nowrap">Zap.</th>
              <th className="py-2 px-1.5">Naziv postavke</th>
              <th className="py-2 px-1.5 text-center whitespace-nowrap">EM</th>
              <th className="py-2 px-1.5 text-right whitespace-nowrap">Kol.</th>
              <th className="py-2 px-1.5 text-right whitespace-nowrap">Cena</th>
              <th className="py-2 px-1.5 text-right whitespace-nowrap">Popust</th>
              {company.inVatSystem && <th className="py-2 px-1.5 text-right whitespace-nowrap">DDV</th>}
              <th className="py-2 px-1.5 text-right whitespace-nowrap">Znesek</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {doc.items.length === 0 ? (
              <tr>
                <td colSpan={company.inVatSystem ? 8 : 7} className="py-6 text-center text-slate-400">
                  Dodajte vsaj eno postavko za prikaz obračuna.
                </td>
              </tr>
            ) : (
              doc.items.map((item, idx) => {
                const line = calculateLineItemTotals(item, company.inVatSystem);
                const rateDecimals = line.effectiveTaxRate % 1 === 0 ? 0 : 1;
                return (
                  <tr key={item.id} className="align-top">
                    <td className="py-2 px-1.5 text-center font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {idx + 1}.
                    </td>
                    <td className="py-2 px-1.5 min-w-[110px]">
                      <div className="font-semibold text-slate-900">{item.name || 'Neimenovana postavka'}</div>
                      {item.description && (
                        <div className="text-[10px] text-slate-500 mt-0.5">{item.description}</div>
                      )}
                    </td>
                    <td className="py-2 px-1.5 text-center text-slate-600 whitespace-nowrap">{item.unit}</td>
                    <td className="py-2 px-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatNumberSI(item.quantity, 2)}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatEUR(item.unitPrice)}
                    </td>
                    <td className="py-2 px-1.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {item.discountPercent > 0 ? `${formatNumberSI(item.discountPercent, 0)} %` : '—'}
                    </td>
                    {company.inVatSystem && (
                      <td className="py-2 px-1.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatNumberSI(line.effectiveTaxRate, rateDecimals)} %
                      </td>
                    )}
                    <td className="py-2 px-1.5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatEUR(line.netTotal)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Podatki za plačilo in rekapitulacija DDV */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-4">
        <div className="space-y-1 text-[10.5px] text-slate-600 min-w-0">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 mb-1">
            PODATKI ZA PLAČILO
          </div>
          <div className="font-mono tabular-nums text-slate-900 font-semibold break-all">
            IBAN: {company.iban || '—'}
          </div>
          <div className="font-mono tabular-nums">
            Sklic: {fullReference || '—'} · Koda namena: {purposeCode}
          </div>
          <div>
            Namen: {DOCUMENT_TYPE_LABELS[doc.type]} {doc.number}
          </div>
          {!company.inVatSystem && (
            <p className="pt-2 italic text-slate-600">
              {NON_VAT_LEGAL_CLAUSE}
            </p>
          )}
          {doc.type === 'racun' && doc.paymentMethod !== 'transakcijski' && (
            <p className="pt-1 text-[10px] text-amber-800">{CASH_FISCAL_NOTE}</p>
          )}
        </div>

        <div className="space-y-1.5 text-[11px]">
          {totals.discountTotal > 0 && (
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span className="whitespace-nowrap">Odobreni popust:</span>
              <span className="font-mono tabular-nums whitespace-nowrap">- {formatEUR(totals.discountTotal)}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-slate-700">
            <span className="whitespace-nowrap">
              {company.inVatSystem ? 'Osnova brez DDV:' : 'Skupaj storitve / blago:'}
            </span>
            <span className="font-mono tabular-nums font-semibold whitespace-nowrap">{formatEUR(totals.netSubtotal)}</span>
          </div>

          {company.inVatSystem ? (
            totals.taxBreakdown.map((row) => (
              <div key={row.rate} className="flex items-center justify-between gap-2 text-slate-600">
                <span className="whitespace-nowrap">
                  DDV {formatNumberSI(row.rate, row.rate % 1 === 0 ? 0 : 1)} %:
                </span>
                <span className="font-mono tabular-nums whitespace-nowrap">{formatEUR(row.tax)}</span>
              </div>
            ))
          ) : (
            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span className="whitespace-nowrap">DDV (ni obračunan):</span>
              <span className="font-mono tabular-nums whitespace-nowrap">{formatEUR(0)}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-slate-300">
            <span className="text-xs font-bold text-[#0067C0] whitespace-nowrap">SKUPAJ ZA PLAČILO:</span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900 whitespace-nowrap">
              {formatEUR(totals.grandTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* UPN QR koda za plačilo (samo za Račun in Predračun) */}
      {includeQr && (
        <div
          data-testid="upn-qr-block"
          className="mt-4 rounded-lg border border-slate-200 bg-slate-50/90 p-3 flex items-center gap-3.5"
        >
          <div className="shrink-0 rounded border border-slate-200 bg-white p-1">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`UPN QR koda za plačilo ${doc.number}`}
                className="w-[76px] h-[76px] block"
              />
            ) : (
              <div className="w-[76px] h-[76px] flex items-center justify-center text-[9px] text-slate-400">
                UPN QR
              </div>
            )}
          </div>
          <div className="min-w-0 space-y-0.5 text-[10.5px]">
            <div className="text-[10px] font-bold tracking-wide text-[#0067C0]">
              UPN QR KODA ZA PLAČILO
            </div>
            <div className="font-semibold text-slate-900 truncate">{company.name}</div>
            <div className="font-mono tabular-nums text-slate-700 break-all">
              IBAN: {company.iban}
            </div>
            <div className="font-mono tabular-nums text-slate-700">
              Sklic: {fullReference} · Koda: {purposeCode} · Znesek: {formatEUR(totals.grandTotal)}
            </div>
            <div className="text-[9.5px] text-slate-500">
              Skenirajte v mobilni banki (UPN QR standard ZBS) za samodejni plačilni nalog.
            </div>
          </div>
        </div>
      )}

      {/* Opomba in noga */}
      {doc.note && (
        <div className="mt-4 pt-3 border-t border-slate-100">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 mb-1">OPOMBA</div>
          <p className="text-[10.5px] text-slate-600 whitespace-pre-line">{doc.note}</p>
        </div>
      )}

      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500">
        <span>{company.operatorName ? `Dokument pripravil: ${company.operatorName}` : ''}</span>
        <span className="italic">{company.defaultFooterNote}</span>
      </div>
    </div>
  );
};
