import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Menu, FilePlus2 } from 'lucide-react';
import { SEED_STATE } from './data/seed';
import type {
  AppState,
  BillingDocument,
  CatalogItem,
  Client,
  CompanyProfile,
  DocumentStatus,
  DocumentType,
} from './types/billing';
import {
  DOCUMENT_TYPE_LABELS,
  addDaysIso,
  computeDashboardMetrics,
  convertDocumentToType,
  createId,
  generateNextDocumentNumber,
} from './utils/billing';
import { exportDocumentToPdf } from './utils/pdfExport';
import { exportStateAsJson, loadAppState, saveAppState } from './utils/storage';
import { Sidebar, type NavSection } from './components/Sidebar';
import { DocumentsView } from './components/DocumentsView';
import { DocumentEditor } from './components/DocumentEditor';
import { ClientsView } from './components/ClientsView';
import { CatalogView } from './components/CatalogView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';

const SECTION_TITLES: Record<NavSection, string> = {
  documents: 'Dokumenti — Ponudbe, predračuni in računi',
  editor: 'Urejevalnik dokumenta',
  clients: 'Adresar strank',
  catalog: 'Katalog izdelkov in storitev',
  settings: 'Nastavitve podjetja (s.p. / d.o.o.) in izvoza PDF',
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeSection, setActiveSection] = useState<NavSection>('documents');
  const [editingDoc, setEditingDoc] = useState<{ doc: BillingDocument; isNew: boolean } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('fakturapro_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      window.localStorage.setItem('fakturapro_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('fakturapro_theme', 'light');
    }
  }, [isDark]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const metrics = useMemo(
    () => computeDashboardMetrics(state.documents, state.company.inVatSystem),
    [state.documents, state.company.inVatSystem],
  );

  const createBlankDocument = (type: DocumentType, prefillClient?: Client): BillingDocument => {
    const today = new Date().toISOString().slice(0, 10);
    const number = generateNextDocumentNumber(
      type,
      state.documents,
      state.company.prefixes,
      Number(today.slice(0, 4)),
    );
    const nowIso = new Date().toISOString();

    return {
      id: createId('doc'),
      type,
      number,
      status: 'nacrt',
      issueDate: today,
      dueDate: addDaysIso(today, state.company.defaultPaymentDays || 8),
      deliveryDate: type === 'racun' ? today : undefined,
      issuePlace: state.company.issuePlace || state.company.city,
      paymentMethod: 'transakcijski',
      purposeCode: state.company.defaultPurposeCode || 'GDSV',
      referenceModel: 'SI00',
      referenceNumber: number.replace(/^[A-Z]+-/, ''),
      clientId: prefillClient?.id,
      clientSnapshot: prefillClient
        ? {
            name: prefillClient.name,
            taxId: prefillClient.taxId,
            isVatPayer: prefillClient.isVatPayer,
            address: prefillClient.address,
            city: prefillClient.city,
            postalCode: prefillClient.postalCode,
            country: prefillClient.country,
            email: prefillClient.email,
            phone: prefillClient.phone,
          }
        : {
            name: '',
            taxId: '',
            isVatPayer: false,
            address: '',
            city: '',
            postalCode: '',
            country: 'Slovenija',
            email: '',
          },
      items: [
        {
          id: createId('item'),
          name: '',
          description: '',
          unit: 'kos',
          quantity: 1,
          unitPrice: 0,
          discountPercent: 0,
          taxRate: state.company.defaultVatRate,
        },
      ],
      note: state.company.defaultPaymentNote,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };

  const handleStartNewDoc = (type: DocumentType = 'ponuda', client?: Client) => {
    const fresh = createBlankDocument(type, client);
    setEditingDoc({ doc: fresh, isNew: true });
    setActiveSection('editor');
  };

  const handleEditDoc = (doc: BillingDocument) => {
    setEditingDoc({ doc: structuredClone(doc), isNew: false });
    setActiveSection('editor');
  };

  const handleExportPdf = (doc: BillingDocument) => {
    try {
      const fileName = exportDocumentToPdf(doc, state.company);
      showToast(`Dokument PDF "${fileName}" je bil samodejno prenesen.`);
    } catch {
      showToast('Pri ustvarjanju dokumenta PDF je prišlo do napake.');
    }
  };

  const handleSaveDocument = (savedDoc: BillingDocument, exportPdfAfter: boolean) => {
    setState((prev) => {
      const exists = prev.documents.some((d) => d.id === savedDoc.id);
      const nextDocs = exists
        ? prev.documents.map((d) => (d.id === savedDoc.id ? savedDoc : d))
        : [savedDoc, ...prev.documents];
      return { ...prev, documents: nextDocs };
    });

    setEditingDoc({ doc: savedDoc, isNew: false });

    if (exportPdfAfter || state.company.autoExportPdfOnSave) {
      handleExportPdf(savedDoc);
    } else {
      showToast(`${DOCUMENT_TYPE_LABELS[savedDoc.type]} ${savedDoc.number} je shranjen.`);
    }
  };

  const handleConvertDocument = (sourceDoc: BillingDocument, targetType: DocumentType) => {
    const today = new Date().toISOString().slice(0, 10);
    const nextNumber = generateNextDocumentNumber(
      targetType,
      state.documents,
      state.company.prefixes,
      Number(today.slice(0, 4)),
    );
    const converted = convertDocumentToType(
      sourceDoc,
      targetType,
      nextNumber,
      today,
      state.company.defaultPaymentDays || 8,
    );

    setState((prev) => ({
      ...prev,
      documents: [converted, ...prev.documents],
    }));

    setEditingDoc({ doc: converted, isNew: false });
    setActiveSection('editor');
    showToast(
      `Dokument ${sourceDoc.number} je pretvorjen v ${DOCUMENT_TYPE_LABELS[targetType].toLowerCase()} ${converted.number}.`,
    );
  };

  const handleStatusChange = (docId: string, status: DocumentStatus) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === docId ? { ...d, status, updatedAt: new Date().toISOString() } : d,
      ),
    }));
  };

  const handleDeleteDocument = (docId: string) => {
    setState((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
    showToast('Dokument je odstranjen.');
  };

  const handleSaveClient = (client: Client) => {
    setState((prev) => {
      const exists = prev.clients.some((c) => c.id === client.id);
      const nextClients = exists
        ? prev.clients.map((c) => (c.id === client.id ? client : c))
        : [client, ...prev.clients];
      return { ...prev, clients: nextClients };
    });
    showToast(`Stranka "${client.name}" je shranjena.`);
  };

  const handleSaveNewClientFromEditor = (snapshot: Omit<Client, 'id'>): Client => {
    const created: Client = { id: createId('cli'), ...snapshot };
    setState((prev) => ({ ...prev, clients: [created, ...prev.clients] }));
    return created;
  };

  const handleDeleteClient = (clientId: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== clientId),
    }));
    showToast('Stranka je odstranjena iz adresarja.');
  };

  const handleSaveCatalogItem = (item: CatalogItem) => {
    setState((prev) => {
      const exists = prev.catalog.some((i) => i.id === item.id);
      const nextCatalog = exists
        ? prev.catalog.map((i) => (i.id === item.id ? item : i))
        : [item, ...prev.catalog];
      return { ...prev, catalog: nextCatalog };
    });
    showToast(`Postavka "${item.name}" je shranjena.`);
  };

  const handleDeleteCatalogItem = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      catalog: prev.catalog.filter((i) => i.id !== itemId),
    }));
    showToast('Postavka je odstranjena iz kataloga.');
  };

  const handleSaveCompany = (company: CompanyProfile) => {
    setState((prev) => ({ ...prev, company }));
    showToast('Nastavitve podjetja so shranjene.');
  };

  const handleImportBackup = (imported: AppState) => {
    setState(imported);
    showToast('Varnostna kopija je uspešno uvožena.');
  };

  const handleResetDemo = () => {
    const fresh = structuredClone(SEED_STATE);
    setState(fresh);
    setActiveSection('documents');
    showToast('Ponastavljeni so začetni vzorčni podatki.');
  };

  return (
    <div className="min-h-screen flex bg-[#F3F5F8] dark:bg-[#111318] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        isCreatingNew={Boolean(editingDoc?.isNew)}
        onNavigate={(section) => {
          if (section === 'editor' && !editingDoc) {
            handleStartNewDoc('ponuda');
          } else {
            setActiveSection(section);
          }
        }}
        onCreateNew={() => handleStartNewDoc('ponuda')}
        docCounts={metrics.counts}
        clientsCount={state.clients.length}
        catalogCount={state.catalog.length}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Zgornja vrstica: kontekst levo, 1 primarno dejanje desno */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between gap-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#161920]/95 backdrop-blur px-4 sm:px-6 h-14">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Odpri meni"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSection !== 'editor' && (
              <button
                type="button"
                onClick={() => handleStartNewDoc('ponuda')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#005A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Izdelaj dokument</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeSection === 'documents' && (
            <DocumentsView
              documents={state.documents}
              company={state.company}
              onCreateNew={(type) => handleStartNewDoc(type)}
              onEdit={handleEditDoc}
              onExportPdf={handleExportPdf}
              onConvert={handleConvertDocument}
              onStatusChange={handleStatusChange}
              onDelete={handleDeleteDocument}
            />
          )}

          {activeSection === 'editor' && editingDoc && (
            <DocumentEditor
              key={editingDoc.doc.id}
              initialDoc={editingDoc.doc}
              isNew={editingDoc.isNew}
              allDocuments={state.documents}
              company={state.company}
              clients={state.clients}
              catalog={state.catalog}
              onSave={handleSaveDocument}
              onCancel={() => setActiveSection('documents')}
              onConvert={handleConvertDocument}
              onSaveNewClient={handleSaveNewClientFromEditor}
            />
          )}

          {activeSection === 'clients' && (
            <ClientsView
              clients={state.clients}
              onSaveClient={handleSaveClient}
              onDeleteClient={handleDeleteClient}
              onCreateDocForClient={(client) => handleStartNewDoc('ponuda', client)}
            />
          )}

          {activeSection === 'catalog' && (
            <CatalogView
              catalog={state.catalog}
              inVatSystem={state.company.inVatSystem}
              defaultVatRate={state.company.defaultVatRate}
              onSaveItem={handleSaveCatalogItem}
              onDeleteItem={handleDeleteCatalogItem}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              company={state.company}
              onSaveCompany={handleSaveCompany}
              onExportBackup={() => exportStateAsJson(state)}
              onImportBackup={handleImportBackup}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
