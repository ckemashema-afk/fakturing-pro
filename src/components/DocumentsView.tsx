import React, { useMemo, useState } from 'react';
import {
  FileDown,
  FilePlus2,
  Search,
  ArrowRightLeft,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
} from 'lucide-react';
import type { BillingDocument, CompanyProfile, DocumentStatus, DocumentType } from '../types/billing';
import {
  DOCUMENT_STATUS_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPE_PLURAL,
  calculateDocumentTotals,
  computeDashboardMetrics,
  filterDocuments,
  formatEUR,
  formatSIDate,
} from '../utils/billing';
import { shouldIncludeUpnQr } from '../utils/upnQr';

interface DocumentsViewProps {
  documents: BillingDocument[];
  company: CompanyProfile;
  onCreateNew: (type: DocumentType) => void;
  onEdit: (doc: BillingDocument) => void;
  onExportPdf: (doc: BillingDocument) => void;
  onConvert: (doc: BillingDocument, targetType: DocumentType) => void;
  onStatusChange: (docId: string, status: DocumentStatus) => void;
  onDelete: (docId: string) => void;
}

const STATUS_TEXT_CLASS: Record<DocumentStatus, string> = {
  nacrt: 'text-slate-600 dark:text-slate-400',
  poslano: 'text-[#0067C0] dark:text-[#60A5FA]',
  prihvaceno: 'text-emerald-700 dark:text-emerald-400',
  placeno: 'text-emerald-700 dark:text-emerald-400',
  isteklo: 'text-amber-700 dark:text-amber-400',
  stornirano: 'text-rose-700 dark:text-rose-400',
};

function getStatusIcon(status: DocumentStatus) {
  if (status === 'placeno' || status === 'prihvaceno') {
    return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
  }
  if (status === 'isteklo' || status === 'stornirano') {
    return <AlertCircle className="w-3.5 h-3.5 shrink-0" />;
  }
  return <Clock className="w-3.5 h-3.5 shrink-0" />;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  company,
  onCreateNew,
  onEdit,
  onExportPdf,
  onConvert,
  onStatusChange,
  onDelete,
}) => {
  const [typeFilter, setTypeFilter] = useState<DocumentType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | 'all'>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const metrics = useMemo(
    () => computeDashboardMetrics(documents, company.inVatSystem),
    [documents, company.inVatSystem],
  );

  const filteredDocs = useMemo(
    () => filterDocuments(documents, { type: typeFilter, status: statusFilter, query }),
    [documents, typeFilter, statusFilter, query],
  );

  const typeTabs: Array<{ id: DocumentType | 'all'; label: string; count: number }> = [
    { id: 'all', label: 'Vsi dokumenti', count: metrics.counts.all },
    { id: 'ponuda', label: DOCUMENT_TYPE_PLURAL.ponuda, count: metrics.counts.ponuda },
    { id: 'predracun', label: DOCUMENT_TYPE_PLURAL.predracun, count: metrics.counts.predracun },
    { id: 'racun', label: DOCUMENT_TYPE_PLURAL.racun, count: metrics.counts.racun },
  ];

  return (
    <div className="space-y-6">
      {/* 4-stolpčni finančni povzetek */}
      <section aria-label="Finančni povzetek" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Skupaj fakturirano</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatEUR(metrics.totalInvoiced)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.counts.racun} izdanih računov
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Plačano</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatEUR(metrics.paidTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Plačani računi</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Čaka na plačilo</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {formatEUR(metrics.awaitingPayment)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Odprti računi in predračuni</div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Odprte ponudbe</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#0067C0] dark:text-[#60A5FA]">
            {formatEUR(metrics.openOffersTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Poslane in potrjene ponudbe</div>
        </div>
      </section>

      {/* Vrstica za filtriranje in tabela */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22]">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
          <div
            role="tablist"
            aria-label="Filtriraj po vrsti dokumenta"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80"
          >
            {typeTabs.map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="doc-search" className="sr-only">
                Išči dokumente
              </label>
              <input
                id="doc-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Išči številko, kupca ali davčno št...."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
              />
            </div>

            <label htmlFor="status-filter" className="sr-only">
              Status dokumenta
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as DocumentStatus | 'all')}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30 focus:border-[#0067C0]"
            >
              <option value="all">Vsi statusi</option>
              {Object.entries(DOCUMENT_STATUS_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => onCreateNew(typeFilter === 'all' ? 'ponuda' : typeFilter)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[#005A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Nov dokument</span>
            </button>
          </div>
        </div>

        {/* Tabela dokumentov */}
        {filteredDocs.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ni najdenih dokumentov
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Spremenite filter iskanja ali takoj izdelajte novo ponudbo, predračun ali račun s samodejnim izvozom v PDF.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => onCreateNew('ponuda')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-4 py-2 text-xs font-medium text-white hover:bg-[#005A9E] cursor-pointer"
              >
                Izdelaj ponudbo
              </button>
              <button
                type="button"
                onClick={() => onCreateNew('predracun')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Izdelaj predračun
              </button>
              <button
                type="button"
                onClick={() => onCreateNew('racun')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Izdelaj račun
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 px-4">Dokument</th>
                  <th className="py-2.5 px-4">Kupec</th>
                  <th className="py-2.5 px-4">Datumi</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Znesek</th>
                  <th className="py-2.5 px-4 text-right">Dejanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredDocs.map((doc) => {
                  const totals = calculateDocumentTotals(doc.items, company.inVatSystem);
                  const hasQr = shouldIncludeUpnQr(doc, company);
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle">
                        <button
                          type="button"
                          onClick={() => onEdit(doc)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#0067C0] dark:group-hover:text-[#60A5FA]">
                            {doc.number}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {DOCUMENT_TYPE_LABELS[doc.type]}
                            {hasQr ? ' · UPN QR' : ''}
                            {doc.relatedDocNumber ? ` · ${doc.relatedDocNumber}` : ''}
                          </div>
                        </button>
                      </td>

                      <td className="py-3 px-4 align-middle">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {doc.clientSnapshot.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {doc.clientSnapshot.city || '—'}
                          {doc.clientSnapshot.taxId ? ` · DŠ ${doc.clientSnapshot.taxId}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        <div>Izdano: {formatSIDate(doc.issueDate)}</div>
                        <div className="text-slate-400 dark:text-slate-500">
                          {doc.type === 'ponuda' ? 'Velja do: ' : 'Rok plačila: '}
                          {formatSIDate(doc.dueDate)}
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span className={STATUS_TEXT_CLASS[doc.status]}>{getStatusIcon(doc.status)}</span>
                          <select
                            aria-label={`Status dokumenta ${doc.number}`}
                            value={doc.status}
                            onChange={(e) => onStatusChange(doc.id, e.target.value as DocumentStatus)}
                            className={`bg-transparent text-xs font-medium focus:outline-none cursor-pointer ${STATUS_TEXT_CLASS[doc.status]}`}
                          >
                            {Object.entries(DOCUMENT_STATUS_LABELS).map(([key, label]) => (
                              <option
                                key={key}
                                value={key}
                                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                              >
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle text-right font-mono tabular-nums font-semibold whitespace-nowrap text-slate-900 dark:text-slate-100">
                        {formatEUR(totals.grandTotal)}
                      </td>

                      <td className="py-3 px-4 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onExportPdf(doc)}
                            aria-label={`Izvozi PDF za ${doc.number}`}
                            title="Samodejni izvoz v PDF"
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0067C0] dark:text-[#60A5FA] hover:bg-[#0067C0]/10 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>

                          {doc.type !== 'racun' && (
                            <button
                              type="button"
                              onClick={() => onConvert(doc, 'racun')}
                              aria-label={`Pretvori ${doc.number} v račun`}
                              title="Pretvori v račun"
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">V račun</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onEdit(doc)}
                            aria-label={`Uredi dokument ${doc.number}`}
                            title="Uredi dokument"
                            className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {confirmDeleteId === doc.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(doc.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label={`Potrdi brisanje ${doc.number}`}
                              className="rounded-md px-2 py-1 text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                            >
                              Izbriši
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(doc.id)}
                              aria-label={`Izbriši dokument ${doc.number}`}
                              title="Izbriši dokument"
                              className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
