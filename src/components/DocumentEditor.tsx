import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowUp,
  ArrowDown,
  Check,
  FileDown,
  Plus,
  Printer,
  Save,
  Trash2,
  UserPlus,
  AlertTriangle,
  Eye,
  PencilLine,
  QrCode,
} from 'lucide-react';
import type {
  BillingDocument,
  CatalogItem,
  Client,
  CompanyProfile,
  DocumentStatus,
  DocumentType,
  LineItem,
  PaymentMethod,
  TaxRate,
} from '../types/billing';
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  addDaysIso,
  calculateDocumentTotals,
  calculateLineItemTotals,
  createId,
  formatEUR,
  generateNextDocumentNumber,
  validateDocumentForSave,
  validateSlovenianTaxId,
} from '../utils/billing';
import { shouldIncludeUpnQr } from '../utils/upnQr';
import { A4Preview } from './A4Preview';

interface DocumentEditorProps {
  initialDoc: BillingDocument;
  isNew: boolean;
  allDocuments: BillingDocument[];
  company: CompanyProfile;
  clients: Client[];
  catalog: CatalogItem[];
  onSave: (doc: BillingDocument, exportPdfAfter: boolean) => void;
  onCancel: () => void;
  onConvert: (doc: BillingDocument, targetType: DocumentType) => void;
  onSaveNewClient: (client: Omit<Client, 'id'>) => Client;
}

const PURPOSE_CODES = [
  { code: 'GDSV', label: 'GDSV — Nakup/prodaja blaga in storitev' },
  { code: 'OTHR', label: 'OTHR — Druga plačila' },
  { code: 'SUPP', label: 'SUPP — Plačilo dobavitelju' },
  { code: 'SCVE', label: 'SCVE — Nakup/prodaja storitev' },
  { code: 'RENT', label: 'RENT — Najemnina' },
];

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  initialDoc,
  isNew,
  allDocuments,
  company,
  clients,
  catalog,
  onSave,
  onCancel,
  onConvert,
  onSaveNewClient,
}) => {
  const [doc, setDoc] = useState<BillingDocument>(initialDoc);
  const [errors, setErrors] = useState<string[]>([]);
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('form');
  const [selectedCatalogId, setSelectedCatalogId] = useState<string>('');
  const [clientSavedToast, setClientSavedToast] = useState(false);

  const totals = useMemo(
    () => calculateDocumentTotals(doc.items, company.inVatSystem),
    [doc.items, company.inVatSystem],
  );

  const taxIdValue = doc.clientSnapshot.taxId.trim();
  const taxIdValid = taxIdValue.length === 0 ? null : validateSlovenianTaxId(taxIdValue);
  const hasUpnQr = shouldIncludeUpnQr(doc, company);

  const handleTypeChange = (nextType: DocumentType) => {
    setDoc((prev) => {
      const year = Number(prev.issueDate.slice(0, 4)) || new Date().getFullYear();
      const nextNum = isNew
        ? generateNextDocumentNumber(nextType, allDocuments, company.prefixes, year)
        : prev.number;
      return {
        ...prev,
        type: nextType,
        number: nextNum,
        referenceNumber: nextNum.replace(/^[A-Z]+-/, ''),
        deliveryDate: nextType === 'racun' ? prev.deliveryDate || prev.issueDate : undefined,
      };
    });
  };

  const handleSelectClient = (clientId: string) => {
    if (!clientId) {
      setDoc((prev) => ({ ...prev, clientId: undefined }));
      return;
    }
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    setDoc((prev) => ({
      ...prev,
      clientId: found.id,
      clientSnapshot: {
        name: found.name,
        taxId: found.taxId,
        isVatPayer: found.isVatPayer,
        address: found.address,
        city: found.city,
        postalCode: found.postalCode,
        country: found.country,
        email: found.email,
        phone: found.phone,
      },
    }));
  };

  const handleAddEmptyItem = () => {
    const newItem: LineItem = {
      id: createId('item'),
      name: '',
      description: '',
      unit: 'kos',
      quantity: 1,
      unitPrice: 0,
      discountPercent: 0,
      taxRate: company.defaultVatRate,
    };
    setDoc((prev) => ({ ...prev, items: [...prev.items, newItem] }));
  };

  const handleAddCatalogItem = (catalogId: string) => {
    const found = catalog.find((c) => c.id === catalogId);
    if (!found) return;
    const newItem: LineItem = {
      id: createId('item'),
      name: found.name,
      description: found.description ?? '',
      unit: found.unit,
      quantity: 1,
      unitPrice: found.unitPrice,
      discountPercent: 0,
      taxRate: found.taxRate,
    };
    setDoc((prev) => ({ ...prev, items: [...prev.items, newItem] }));
    setSelectedCatalogId('');
  };

  const updateItem = (itemId: string, patch: Partial<LineItem>) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= doc.items.length) return;
    setDoc((prev) => {
      const next = [...prev.items];
      const [removed] = next.splice(index, 1);
      next.splice(targetIndex, 0, removed);
      return { ...prev, items: next };
    });
  };

  const removeItem = (itemId: string) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== itemId),
    }));
  };

  const handleIssueDateChange = (newDate: string) => {
    setDoc((prev) => ({
      ...prev,
      issueDate: newDate,
      dueDate: addDaysIso(newDate, company.defaultPaymentDays || 8),
      deliveryDate: prev.type === 'racun' ? newDate : prev.deliveryDate,
    }));
  };

  const handleSave = (exportPdfAfter: boolean) => {
    const validationErrors = validateDocumentForSave(doc);
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      setMobileTab('form');
      return;
    }
    setErrors([]);
    onSave(
      {
        ...doc,
        updatedAt: new Date().toISOString(),
      },
      exportPdfAfter,
    );
  };

  const handleSaveClientSnapshot = () => {
    if (!doc.clientSnapshot.name.trim()) return;
    const created = onSaveNewClient(doc.clientSnapshot);
    setDoc((prev) => ({ ...prev, clientId: created.id }));
    setClientSavedToast(true);
    setTimeout(() => setClientSavedToast(false), 2500);
  };

  const canSaveClientToAddressBook =
    doc.clientSnapshot.name.trim().length > 0 &&
    !clients.some(
      (c) =>
        c.name.trim().toLowerCase() === doc.clientSnapshot.name.trim().toLowerCase() &&
        c.taxId.trim() === doc.clientSnapshot.taxId.trim(),
    );

  return (
    <div className="space-y-5">
      {/* Orodna vrstica urejevalnika */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Nazaj</span>
          </button>

          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {isNew ? `Nov dokument: ${DOCUMENT_TYPE_LABELS[doc.type]}` : `${DOCUMENT_TYPE_LABELS[doc.type]} ${doc.number}`}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              Skupaj: {formatEUR(totals.grandTotal)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {doc.type !== 'racun' && (
            <button
              type="button"
              onClick={() => {
                const errs = validateDocumentForSave(doc);
                if (errs.length > 0) {
                  setErrors(errs);
                  return;
                }
                onConvert(doc, 'racun');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Pretvori v račun</span>
            </button>
          )}

          {doc.type === 'ponuda' && (
            <button
              type="button"
              onClick={() => {
                const errs = validateDocumentForSave(doc);
                if (errs.length > 0) {
                  setErrors(errs);
                  return;
                }
                onConvert(doc, 'predracun');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>V predračun</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Natisni</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Shrani</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#005A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Shrani in izvozi PDF</span>
          </button>
        </div>
      </div>

      {/* Preklopnik na ožjih zaslonih */}
      <div className="no-print flex xl:hidden items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 w-fit">
        <button
          type="button"
          onClick={() => setMobileTab('form')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            mobileTab === 'form'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <PencilLine className="w-3.5 h-3.5" />
          <span>Urejanje</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            mobileTab === 'preview'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>A4 Predogled</span>
        </button>
      </div>

      {/* Napake pri preverjanju */}
      {errors.length > 0 && (
        <div
          role="alert"
          className="no-print rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Prosimo, popravite naslednje podatke pred shranjevanjem:</span>
          </div>
          <ul className="mt-2 list-disc pl-5 space-y-1 text-xs">
            {errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Delovno območje */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Obrazec */}
        <div
          className={`no-print xl:col-span-6 space-y-5 ${
            mobileTab === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Vrsta in glava dokumenta */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Vrsta in glava dokumenta
              </h3>

              <div
                role="group"
                aria-label="Vrsta dokumenta"
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {(['ponuda', 'predracun', 'racun'] as DocumentType[]).map((t) => {
                  const active = doc.type === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTypeChange(t)}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-[#0067C0] dark:text-[#60A5FA] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {DOCUMENT_TYPE_LABELS[t]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="doc-number" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Številka dokumenta
                </label>
                <input
                  id="doc-number"
                  type="text"
                  value={doc.number}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      number: e.target.value,
                      referenceNumber: e.target.value.replace(/^[A-Z]+-/, ''),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              <div>
                <label htmlFor="doc-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  id="doc-status"
                  value={doc.status}
                  onChange={(e) => setDoc((prev) => ({ ...prev, status: e.target.value as DocumentStatus }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                >
                  {Object.entries(DOCUMENT_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="doc-payment" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Način plačila
                </label>
                <select
                  id="doc-payment"
                  value={doc.paymentMethod}
                  onChange={(e) =>
                    setDoc((prev) => ({ ...prev, paymentMethod: e.target.value as PaymentMethod }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                >
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="doc-issue-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Datum izdaje
                </label>
                <input
                  id="doc-issue-date"
                  type="date"
                  value={doc.issueDate}
                  onChange={(e) => handleIssueDateChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              <div>
                <label htmlFor="doc-due-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {doc.type === 'ponuda' ? 'Ponudba velja do' : 'Rok plačila'}
                </label>
                <input
                  id="doc-due-date"
                  type="date"
                  value={doc.dueDate}
                  onChange={(e) => setDoc((prev) => ({ ...prev, dueDate: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              {doc.type === 'racun' ? (
                <div>
                  <label htmlFor="doc-delivery-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Datum storitve / dobave *
                  </label>
                  <input
                    id="doc-delivery-date"
                    type="date"
                    value={doc.deliveryDate ?? doc.issueDate}
                    onChange={(e) => setDoc((prev) => ({ ...prev, deliveryDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="doc-place" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Kraj izdaje
                  </label>
                  <input
                    id="doc-place"
                    type="text"
                    value={doc.issuePlace}
                    onChange={(e) => setDoc((prev) => ({ ...prev, issuePlace: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                  />
                </div>
              )}
            </div>

            {/* UPN QR podatki za plačilo */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              {doc.type === 'racun' && (
                <div>
                  <label htmlFor="doc-place-rac" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Kraj izdaje
                  </label>
                  <input
                    id="doc-place-rac"
                    type="text"
                    value={doc.issuePlace}
                    onChange={(e) => setDoc((prev) => ({ ...prev, issuePlace: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                  />
                </div>
              )}

              <div>
                <label htmlFor="doc-ref-model" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Model sklica
                </label>
                <select
                  id="doc-ref-model"
                  value={doc.referenceModel}
                  onChange={(e) => setDoc((prev) => ({ ...prev, referenceModel: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                >
                  <option value="SI00">SI00</option>
                  <option value="SI12">SI12</option>
                  <option value="SI99">SI99</option>
                </select>
              </div>

              <div className={doc.type === 'racun' ? 'sm:col-span-1' : 'sm:col-span-2'}>
                <label htmlFor="doc-ref" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Sklic na številko
                </label>
                <input
                  id="doc-ref"
                  type="text"
                  value={doc.referenceNumber}
                  onChange={(e) => setDoc((prev) => ({ ...prev, referenceNumber: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="doc-purpose" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Koda namena
                </label>
                <select
                  id="doc-purpose"
                  value={doc.purposeCode}
                  onChange={(e) => setDoc((prev) => ({ ...prev, purposeCode: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                >
                  {PURPOSE_CODES.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(doc.type === 'racun' || doc.type === 'predracun') && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <QrCode className="w-3.5 h-3.5 text-[#0067C0] shrink-0" />
                <span>
                  {hasUpnQr
                    ? 'Plačilna koda UPN QR (ZBS standard) je samodejno vključena na predogledu in v PDF.'
                    : 'Za prikaz kode UPN QR vnesite IBAN podjetja v nastavitvah.'}
                </span>
              </div>
            )}
          </section>

          {/* Podatki o kupcu */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Kupec / Prejemnik
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                {canSaveClientToAddressBook && (
                  <button
                    type="button"
                    onClick={handleSaveClientSnapshot}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#0067C0]" />
                    <span>Shrani v adresar</span>
                  </button>
                )}
                {clientSavedToast && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="w-3.5 h-3.5" /> Shranjeno
                  </span>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="client-picker" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Hitra izbira iz adresarja
              </label>
              <select
                id="client-picker"
                value={doc.clientId ?? ''}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
              >
                <option value="">— Izberite kupca ali vnesite ročno spodaj —</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name} {client.taxId ? `(DŠ: ${client.taxId})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="client-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Naziv kupca *
                </label>
                <input
                  id="client-name"
                  type="text"
                  value={doc.clientSnapshot.name}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      clientSnapshot: { ...prev.clientSnapshot, name: e.target.value },
                    }))
                  }
                  placeholder="npr. Triglav Turizem d.o.o."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="client-taxid" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Davčna številka kupca
                  </label>
                  {taxIdValid !== null && (
                    <span
                      className={`text-[11px] font-medium ${
                        taxIdValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {taxIdValid ? 'Veljavna DŠ' : 'Neveljavna DŠ'}
                    </span>
                  )}
                </div>
                <input
                  id="client-taxid"
                  type="text"
                  maxLength={10}
                  value={doc.clientSnapshot.taxId}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      clientSnapshot: {
                        ...prev.clientSnapshot,
                        taxId: e.target.value.toUpperCase().replace(/[^0-9SI]/g, ''),
                      },
                    }))
                  }
                  placeholder="8 števk (ali SI...)"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
              <div className="sm:col-span-3">
                <label htmlFor="client-address" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Ulica in hišna številka
                </label>
                <input
                  id="client-address"
                  type="text"
                  value={doc.clientSnapshot.address}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      clientSnapshot: { ...prev.clientSnapshot, address: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              <div className="sm:col-span-1">
                <label htmlFor="client-zip" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Pošt. št.
                </label>
                <input
                  id="client-zip"
                  type="text"
                  value={doc.clientSnapshot.postalCode}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      clientSnapshot: { ...prev.clientSnapshot, postalCode: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="client-city" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Kraj / Mesto
                </label>
                <input
                  id="client-city"
                  type="text"
                  value={doc.clientSnapshot.city}
                  onChange={(e) =>
                    setDoc((prev) => ({
                      ...prev,
                      clientSnapshot: { ...prev.clientSnapshot, city: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(doc.clientSnapshot.isVatPayer)}
                onChange={(e) =>
                  setDoc((prev) => ({
                    ...prev,
                    clientSnapshot: { ...prev.clientSnapshot, isVatPayer: e.target.checked },
                  }))
                }
                className="h-3.5 w-3.5 rounded accent-[#0067C0]"
              />
              <span>Kupec je zavezanec za DDV (prikaži kot ID za DDV: SI...)</span>
            </label>
          </section>

          {/* Postavke dokumenta */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Postavke in obračun ({doc.items.length})
              </h3>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="catalog-quick-add" className="sr-only">
                  Dodaj postavko iz kataloga
                </label>
                <select
                  id="catalog-quick-add"
                  value={selectedCatalogId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedCatalogId(val);
                    if (val) handleAddCatalogItem(val);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                >
                  <option value="">+ Dodaj iz kataloga...</option>
                  {catalog.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({formatEUR(cat.unitPrice)} / {cat.unit})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAddEmptyItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova postavka</span>
                </button>
              </div>
            </div>

            {doc.items.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Dokument še nima postavk. Izberite postavko iz kataloga ali dodajte novo.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {doc.items.map((item, idx) => {
                  const lineTotals = calculateLineItemTotals(item, company.inVatSystem);
                  return (
                    <div key={item.id} className="py-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor={`item-name-${item.id}`}
                              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                            >
                              {idx + 1}. Naziv postavke *
                            </label>
                            <input
                              id={`item-name-${item.id}`}
                              type="text"
                              value={item.name}
                              onChange={(e) => updateItem(item.id, { name: e.target.value })}
                              placeholder="Naziv storitve ali izdelka"
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`item-desc-${item.id}`}
                              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                            >
                              Dodatni opis (neobvezno)
                            </label>
                            <input
                              id={`item-desc-${item.id}`}
                              type="text"
                              value={item.description ?? ''}
                              onChange={(e) => updateItem(item.id, { description: e.target.value })}
                              placeholder="Kratek opis postavke"
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 pt-5 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Premakni postavko ${idx + 1} gor`}
                            className="rounded p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === doc.items.length - 1}
                            aria-label={`Premakni postavko ${idx + 1} dol`}
                            className="rounded p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            aria-label={`Odstrani postavko ${item.name || idx + 1}`}
                            className="rounded p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
                        <div>
                          <label
                            htmlFor={`item-unit-${item.id}`}
                            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Enota (EM)
                          </label>
                          <input
                            id={`item-unit-${item.id}`}
                            type="text"
                            value={item.unit}
                            onChange={(e) => updateItem(item.id, { unit: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`item-qty-${item.id}`}
                            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Količina
                          </label>
                          <input
                            id={`item-qty-${item.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(item.id, { quantity: Number.parseFloat(e.target.value) || 0 })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`item-price-${item.id}`}
                            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Cena (€)
                          </label>
                          <input
                            id={`item-price-${item.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateItem(item.id, { unitPrice: Number.parseFloat(e.target.value) || 0 })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`item-disc-${item.id}`}
                            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            Popust (%)
                          </label>
                          <input
                            id={`item-disc-${item.id}`}
                            type="number"
                            step="1"
                            min="0"
                            max="100"
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateItem(item.id, {
                                discountPercent: Number.parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums text-right text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`item-vat-${item.id}`}
                            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                          >
                            DDV (%)
                          </label>
                          <select
                            id={`item-vat-${item.id}`}
                            disabled={!company.inVatSystem}
                            value={company.inVatSystem ? item.taxRate : 0}
                            onChange={(e) =>
                              updateItem(item.id, { taxRate: Number(e.target.value) as TaxRate })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                          >
                            <option value={22}>22 %</option>
                            <option value={9.5}>9,5 %</option>
                            <option value={5}>5 %</option>
                            <option value={0}>0 %</option>
                          </select>
                        </div>

                        <div className="text-right pb-1.5">
                          <div className="text-[11px] text-slate-400">Znesek</div>
                          <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {formatEUR(lineTotals.netTotal)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Opomba */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-5 space-y-3">
            <label htmlFor="doc-note" className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
              Opomba na dokumentu
            </label>
            <textarea
              id="doc-note"
              rows={3}
              value={doc.note}
              onChange={(e) => setDoc((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Plačilni pogoji, rok dobave ali dodatna navodila za kupca..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
            />
          </section>
        </div>

        {/* A4 predogled v realnem času */}
        <div
          className={`xl:col-span-6 xl:sticky xl:top-20 ${
            mobileTab === 'form' ? 'hidden xl:block' : 'block'
          }`}
        >
          <div className="no-print mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
            <span>A4 predogled v realnem času</span>
            <span className="font-mono tabular-nums">210 × 297 mm</span>
          </div>
          <A4Preview doc={doc} company={company} />
        </div>
      </div>
    </div>
  );
};
