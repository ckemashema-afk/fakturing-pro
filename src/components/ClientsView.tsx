import React, { useMemo, useState } from 'react';
import { FilePlus2, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import type { Client } from '../types/billing';
import { createId, validateSlovenianTaxId } from '../utils/billing';

interface ClientsViewProps {
  clients: Client[];
  onSaveClient: (client: Client) => void;
  onDeleteClient: (clientId: string) => void;
  onCreateDocForClient: (client: Client) => void;
}

const EMPTY_CLIENT: Omit<Client, 'id'> = {
  name: '',
  taxId: '',
  isVatPayer: false,
  address: '',
  city: '',
  postalCode: '',
  country: 'Slovenija',
  email: '',
  phone: '',
  note: '',
};

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  onSaveClient,
  onDeleteClient,
  onCreateDocForClient,
}) => {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Client | null>(null);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.taxId.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q),
    );
  }, [clients, query]);

  const handleOpenNew = () => {
    setFormError('');
    setEditing({ id: createId('cli'), ...EMPTY_CLIENT });
  };

  const handleOpenEdit = (client: Client) => {
    setFormError('');
    setEditing({ ...client });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) {
      setFormError('Naziv stranke je obvezen.');
      return;
    }
    if (editing.taxId.trim() && !validateSlovenianTaxId(editing.taxId)) {
      setFormError('Davčna številka ni veljavna (zahteva se 8 veljavnih števk).');
      return;
    }
    onSaveClient(editing);
    setEditing(null);
  };

  const taxIdValid = editing && editing.taxId.trim().length > 0 ? validateSlovenianTaxId(editing.taxId) : null;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#181B22]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="clients-search" className="sr-only">
              Išči stranke
            </label>
            <input
              id="clients-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Išči naziv, davčno št. ali kraj..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
            />
          </div>

          <button
            type="button"
            onClick={handleOpenNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0067C0] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#005A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nova stranka</span>
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ni najdenih strank
            </h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Dodajte novo stranko, da jo boste lahko z enim klikom izbrali v ponudbah, predračunih in računih.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 px-4">Naziv stranke</th>
                  <th className="py-2.5 px-4">Davčna št.</th>
                  <th className="py-2.5 px-4">Naslov in kraj</th>
                  <th className="py-2.5 px-4">Kontakt</th>
                  <th className="py-2.5 px-4 text-right">Dejanja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((client) => (
                  <tr key={client.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {client.name}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {client.taxId ? (client.isVatPayer ? `SI${client.taxId.replace(/^SI/i, '')}` : client.taxId) : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {client.address ? `${client.address}, ` : ''}
                      {client.postalCode} {client.city}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <div>{client.email || '—'}</div>
                      {client.phone && <div className="text-slate-400 font-mono tabular-nums">{client.phone}</div>}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onCreateDocForClient(client)}
                          aria-label={`Nova ponudba za ${client.name}`}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#0067C0] dark:text-[#60A5FA] hover:bg-[#0067C0]/10 whitespace-nowrap cursor-pointer"
                        >
                          <FilePlus2 className="w-3.5 h-3.5" />
                          <span>Ponudba</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(client)}
                          aria-label={`Uredi stranko ${client.name}`}
                          className="rounded-md p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClient(client.id)}
                          aria-label={`Izbriši stranko ${client.name}`}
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
          aria-labelledby="client-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="client-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {clients.some((c) => c.id === editing.id) ? 'Uredi podatke stranke' : 'Nova stranka'}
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

            {formError && (
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label htmlFor="modal-cli-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Naziv podjetja ali s.p. *
                </label>
                <input
                  id="modal-cli-name"
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="modal-cli-taxid" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Davčna številka
                  </label>
                  {taxIdValid !== null && (
                    <span className={`text-[11px] font-medium ${taxIdValid ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {taxIdValid ? 'Veljavna' : 'Neveljavna'}
                    </span>
                  )}
                </div>
                <input
                  id="modal-cli-taxid"
                  type="text"
                  maxLength={10}
                  value={editing.taxId}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      taxId: e.target.value.toUpperCase().replace(/[^0-9SI]/g, ''),
                    })
                  }
                  placeholder="8 števk"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="modal-cli-email" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  E-pošta
                </label>
                <input
                  id="modal-cli-email"
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.isVatPayer)}
                    onChange={(e) => setEditing({ ...editing, isVatPayer: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-[#0067C0]"
                  />
                  <span>Stranka je zavezanec za DDV (ID za DDV SI...)</span>
                </label>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="modal-cli-address" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Naslov
                </label>
                <input
                  id="modal-cli-address"
                  type="text"
                  value={editing.address}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="modal-cli-zip" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Poštna številka
                </label>
                <input
                  id="modal-cli-zip"
                  type="text"
                  value={editing.postalCode}
                  onChange={(e) => setEditing({ ...editing, postalCode: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
              </div>

              <div>
                <label htmlFor="modal-cli-city" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Kraj / Mesto
                </label>
                <input
                  id="modal-cli-city"
                  type="text"
                  value={editing.city}
                  onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0067C0]/30"
                />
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
                Shrani stranko
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
