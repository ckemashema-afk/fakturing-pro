import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Save, Upload, Check } from 'lucide-react';
import type { AppState, CompanyProfile, LegalForm, TaxRate } from '../types/billing';
import { LEGAL_FORM_LABELS, validateSlovenianTaxId } from '../utils/billing';

interface SettingsViewProps {
  company: CompanyProfile;
  onSaveCompany: (company: CompanyProfile) => void;
  onExportBackup: () => void;
  onImportBackup: (state: AppState) => void;
  onResetDemo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  company,
  onSaveCompany,
  onExportBackup,
  onImportBackup,
  onResetDemo,
}) => {
  const [form, setForm] = useState<CompanyProfile>(company);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const taxIdValid = form.taxId.trim().length > 0 ? validateSlovenianTaxId(form.taxId) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Naziv podjetja ali s.p. je obvezen.');
      return;
    }
    if (form.taxId.trim() && !validateSlovenianTaxId(form.taxId)) {
      setErrorMsg('Vnesena davčna številka podjetja ni veljavna (zahteva se 8 veljavnih števk).');
      return;
    }
    setErrorMsg('');
    onSaveCompany(form);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErrorMsg('Logotip ne sme biti večji od 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed.company || !Array.isArray(parsed.documents)) {
          setErrorMsg('Izbrana datoteka JSON ni veljavna varnostna kopija FakturaPro.');
          return;
        }
        onImportBackup(parsed);
        setForm(parsed.company);
        setErrorMsg('');
      } catch {
        setErrorMsg('Napaka pri branju datoteke JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {savedBanner && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>Nastavitve podjetja so shranjene in uveljavljene za vse dokumente PDF ter UPN QR.</span>
        </div>
      )}

      {/* Podatki o izdajatelju */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Podatki o izdajatelju (s.p. / podjetje po slovenski zakonodaji)
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="comp-legal-form" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Pravna oblika
            </label>
            <select
              id="comp-legal-form"
              value={form.legalForm}
              onChange={(e) => setForm({ ...form, legalForm: e.target.value as LegalForm })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            >
              {Object.entries(LEGAL_FORM_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="comp-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Naziv podjetja / s.p. *
            </label>
            <input
              id="comp-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="npr. Digitalne rešitve, Luka Kovač s.p."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="comp-taxid" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Davčna številka (8 števk)
              </label>
              {taxIdValid !== null && (
                <span className={`text-[11px] font-medium ${taxIdValid ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {taxIdValid ? 'Veljavna DŠ' : 'Neveljavna DŠ'}
                </span>
              )}
            </div>
            <input
              id="comp-taxid"
              type="text"
              maxLength={10}
              value={form.taxId}
              onChange={(e) =>
                setForm({ ...form, taxId: e.target.value.toUpperCase().replace(/[^0-9SI]/g, '') })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <label htmlFor="comp-regnum" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Matična številka (AJPES)
            </label>
            <input
              id="comp-regnum"
              type="text"
              maxLength={12}
              value={form.registrationNumber}
              onChange={(e) => setForm({ ...form, registrationNumber: e.target.value.replace(/\D/g, '') })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="comp-register-note" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Vpis v poslovni register (obvezno po ZGD-1)
            </label>
            <input
              id="comp-register-note"
              type="text"
              value={form.businessRegisterNote}
              onChange={(e) => setForm({ ...form, businessRegisterNote: e.target.value })}
              placeholder="npr. Vpisan v Poslovni register Slovenije (AJPES Ljubljana)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <label htmlFor="comp-address" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Naslov sedeža
            </label>
            <input
              id="comp-address"
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="comp-zip" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Pošt. št.
              </label>
              <input
                id="comp-zip"
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="comp-city" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kraj / Mesto
              </label>
              <input
                id="comp-city"
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="comp-iban" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              TRR / IBAN za UPN QR plačila *
            </label>
            <input
              id="comp-iban"
              type="text"
              value={form.iban}
              onChange={(e) => setForm({ ...form, iban: e.target.value.toUpperCase() })}
              placeholder="SI56 0201 0026 1234 567"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="comp-bank" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Naziv banke
              </label>
              <input
                id="comp-bank"
                type="text"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
              />
            </div>
            <div>
              <label htmlFor="comp-issue-place" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Kraj izdaje
              </label>
              <input
                id="comp-issue-place"
                type="text"
                value={form.issuePlace}
                onChange={(e) => setForm({ ...form, issuePlace: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
              />
            </div>
          </div>

          <div>
            <label htmlFor="comp-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              E-pošta
            </label>
            <input
              id="comp-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <label htmlFor="comp-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Telefon
            </label>
            <input
              id="comp-phone"
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <label htmlFor="comp-operator" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Dokument pripravil (ime osebe)
            </label>
            <input
              id="comp-operator"
              type="text"
              value={form.operatorName}
              onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Logotip podjetja za glavo PDF
            </span>
            <div className="flex items-center gap-3">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Izberi PNG / JPG
              </button>
              {form.logoDataUrl && (
                <>
                  <img
                    src={form.logoDataUrl}
                    alt="Predogled logotipa"
                    className="h-8 max-w-[100px] object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, logoDataUrl: undefined })}
                    className="text-xs text-rose-600 hover:underline cursor-pointer"
                  >
                    Odstrani
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* DDV status, številčenje, UPN QR in PDF izvoz */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-6 space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Status DDV, številčenje, UPN QR in samodejni PDF izvoz
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.inVatSystem}
              onChange={(e) => setForm({ ...form, inVatSystem: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded accent-[#0067C0]"
            />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Podjetje je zavezanec za DDV
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Če ni označeno (mali davčni zavezanec s.p.), se na PDF samodejno izpiše klavzula po 1. odst. 94. člena ZDDV-1.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={form.autoExportPdfOnSave}
              onChange={(e) => setForm({ ...form, autoExportPdfOnSave: e.target.checked })}
              className="mt-0.5 h-4 w-4 rounded accent-[#0067C0]"
            />
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Samodejno izvozi PDF ob vsakem shranjevanju
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Ob kliku na gumb Shrani se takoj prenese posodobljen dokument PDF s kodo UPN QR.
              </div>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3.5">
          <div>
            <label htmlFor="pref-pon" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Predpona ponudbe
            </label>
            <input
              id="pref-pon"
              type="text"
              value={form.prefixes.ponuda}
              onChange={(e) =>
                setForm({ ...form, prefixes: { ...form.prefixes, ponuda: e.target.value.toUpperCase() } })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pref-pre" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Predpona predračuna
            </label>
            <input
              id="pref-pre"
              type="text"
              value={form.prefixes.predracun}
              onChange={(e) =>
                setForm({ ...form, prefixes: { ...form.prefixes, predracun: e.target.value.toUpperCase() } })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pref-rac" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Predpona računa
            </label>
            <input
              id="pref-rac"
              type="text"
              value={form.prefixes.racun}
              onChange={(e) =>
                setForm({ ...form, prefixes: { ...form.prefixes, racun: e.target.value.toUpperCase() } })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="def-vat" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Privzeti DDV
            </label>
            <select
              id="def-vat"
              value={form.defaultVatRate}
              onChange={(e) => setForm({ ...form, defaultVatRate: Number(e.target.value) as TaxRate })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            >
              <option value={22}>22 %</option>
              <option value={9.5}>9,5 %</option>
              <option value={5}>5 %</option>
              <option value={0}>0 %</option>
            </select>
          </div>

          <div>
            <label htmlFor="def-days" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Rok plačila (dni)
            </label>
            <input
              id="def-days"
              type="number"
              min="0"
              max="365"
              value={form.defaultPaymentDays}
              onChange={(e) =>
                setForm({ ...form, defaultPaymentDays: Number.parseInt(e.target.value, 10) || 8 })
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="def-purpose" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Koda namena
            </label>
            <select
              id="def-purpose"
              value={form.defaultPurposeCode}
              onChange={(e) => setForm({ ...form, defaultPurposeCode: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            >
              <option value="GDSV">GDSV</option>
              <option value="OTHR">OTHR</option>
              <option value="SUPP">SUPP</option>
              <option value="SCVE">SCVE</option>
              <option value="RENT">RENT</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="def-footer" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Privzeta opomba v nogi PDF
          </label>
          <input
            id="def-footer"
            type="text"
            value={form.defaultFooterNote}
            onChange={(e) => setForm({ ...form, defaultFooterNote: e.target.value })}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0067C0] px-5 py-2 text-xs font-semibold text-white hover:bg-[#005A9E] transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Shrani nastavitve</span>
          </button>
        </div>
      </section>

      {/* Lokalna varnostna kopija za Windows */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22] p-6 space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Lokalna varnostna kopija podatkov (JSON)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Vsi vaši dokumenti, stranke in katalog se hranijo lokalno v brskalniku. Izvozite varnostno kopijo na računalnik Windows ali uvozite obstoječo datoteko.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Izvozi varnostno kopijo (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Uvozi varnostno kopijo</span>
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Ponastavi začetne podatke</span>
          </button>
        </div>
      </section>
    </form>
  );
};
