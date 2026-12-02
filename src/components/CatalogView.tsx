import React, { useMemo, useState } from 'react';
import { Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { CatalogItem, TaxRate } from '../types/billing';
import { createId, formatEUR, formatNumberSI } from '../utils/billing';

interface CatalogViewProps {
  catalog: CatalogItem[];
  inVatSystem: boolean;
  defaultVatRate: TaxRate;
  onSaveItem: (item: CatalogItem) => void;
  onDeleteItem: (itemId: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  catalog,
  inVatSystem,
  defaultVatRate,
  onSaveItem,
  onDeleteItem,
}) => {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.sku ?? '').toLowerCase().includes(q) ||
        (i.description ?? '').toLowerCase().includes(q),
    );
  }, [catalog, query]);

  const handleOpenNew = () => {
    setError('');
    setEditing({
      id: createId('cat'),
      sku: '',
      name: '',
      description: '',
      unit: 'kos',
      unitPrice: 0,
      taxRate: defaultVatRate,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) {
      setError('Naziv storitve ali izdelka je obvezen.');
      return;
    }
    if (!Number.isFinite(editing.unitPrice) || editing.unitPrice < 0) {
      setError('Cena na enoto ne more biti negativna.');
      return;
    }
    onSaveItem(editing);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="catalog-search" className="sr-only">
              Išči po katalogu postavk
            </label>
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Išči naziv ali šifro postavke..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <button
            type="button"
            onClick={handleOpenNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#005A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova postavka</span>
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Katalog postavk je prazen
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Shranite pogoste storitve in izdelke za hitro dodajanje v ponudbe, predračune in račune.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 px-4">Šifra</th>
                  <th className="py-2.5 px-4">Naziv in opis</th>
                  <th className="py-2.5 px-4">Enota (EM)</th>
                  <th className="py-2.5 px-4 text-right">Cena brez DDV</th>
                  <th className="py-2.5 px-4 text-right">DDV</th>
                  <th className="py-2.5 px-4 text-right">Dejanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {item.sku || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.name}</div>
                      {item.description && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{item.unit}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatEUR(item.unitPrice)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {inVatSystem ? `${formatNumberSI(item.taxRate, item.taxRate % 1 === 0 ? 0 : 1)} %` : '0 %'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setEditing({ ...item });
                          }}
                          aria-label={`Uredi postavko ${item.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`Izbriši postavko ${item.name}`}
                          className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="cat-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {catalog.some((c) => c.id === editing.id) ? 'Uredi postavko kataloga' : 'Nova postavka kataloga'}
              </h3>
              <button
                type="button"
                aria-label="Zapri"
                onClick={() => setEditing(null)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="cat-sku" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Šifra (neobvezno)
                </label>
                <input
                  id="cat-sku"
                  type="text"
                  value={editing.sku ?? ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="cat-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Naziv izdelka ali storitve *
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="cat-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Opis postavke
                </label>
                <input
                  id="cat-desc"
                  type="text"
                  value={editing.description ?? ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="cat-unit" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Enota mere
                </label>
                <input
                  id="cat-unit"
                  type="text"
                  value={editing.unit}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="cat-price" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cena brez DDV (€)
                </label>
                <input
                  id="cat-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editing.unitPrice}
                  onChange={(e) =>
                    setEditing({ ...editing, unitPrice: Number.parseFloat(e.target.value) || 0 })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="cat-vat" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Stopnja DDV
                </label>
                <select
                  id="cat-vat"
                  value={editing.taxRate}
                  onChange={(e) => setEditing({ ...editing, taxRate: Number(e.target.value) as TaxRate })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                >
                  <option value={22}>22 %</option>
                  <option value={9.5}>9,5 %</option>
                  <option value={5}>5 %</option>
                  <option value={0}>0 %</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Prekliči
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0067C0] px-4 py-2 text-xs font-medium text-white hover:bg-[#005A9E] cursor-pointer"
              >
                Shrani postavko
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
