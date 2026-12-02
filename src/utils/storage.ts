import { SEED_STATE } from '../data/seed';
import type { AppState } from '../types/billing';

const STORAGE_KEY = 'fakturapro_si_state_v1';

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return structuredClone(SEED_STATE);
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || !parsed.company || !Array.isArray(parsed.documents)) {
      return structuredClone(SEED_STATE);
    }
    return {
      company: { ...SEED_STATE.company, ...parsed.company },
      clients: Array.isArray(parsed.clients) ? parsed.clients : SEED_STATE.clients,
      catalog: Array.isArray(parsed.catalog) ? parsed.catalog : SEED_STATE.catalog,
      documents: parsed.documents,
    };
  } catch {
    return structuredClone(SEED_STATE);
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function exportStateAsJson(state: AppState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `FakturaPro_varnostna_kopija_${dateStamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
