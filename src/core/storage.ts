import type { AppState, LangCode, LanguageProfile } from '../types';

const DB_NAME = 'qalam_grammar_db';
const STORE = 'app_state';
const KEY = 'primary';
const LS_FALLBACK = 'qalam_grammar_state_v1';

export function defaultProfile(lang: LangCode): LanguageProfile {
  return {
    lang,
    estimatedLevel: null,
    diagnosticDone: false,
    dailyGoal: 8,
    scriptPrefs: {
      showHarakat: true,
      showTransliteration: lang === 'arz',
      speechRate: lang === 'arz' ? 0.85 : 0.95,
    },
  };
}

export function createInitialState(): AppState {
  return {
    activeLang: 'en',
    theme: 'light',
    streakDays: 0,
    lastStudyDate: null,
    todayCount: 0,
    profiles: {
      en: defaultProfile('en'),
      'pt-BR': defaultProfile('pt-BR'),
      arz: defaultProfile('arz'),
    },
    progress: {},
    customRules: [],
    customExercises: [],
    attempts: [],
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadState(): Promise<AppState> {
  try {
    const db = await openDb();
    const raw = await new Promise<AppState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result as AppState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (raw) return mergeDefaults(raw);
  } catch {
    // fallback to localStorage
  }
  try {
    const ls = localStorage.getItem(LS_FALLBACK);
    if (ls) return mergeDefaults(JSON.parse(ls) as AppState);
  } catch {
    // ignore corrupt fallback
  }
  return createInitialState();
}

export async function saveState(state: AppState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK, JSON.stringify(state));
  } catch {
    // quota fallback ignored
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(state, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // already saved to localStorage
  }
}

function mergeDefaults(raw: Partial<AppState>): AppState {
  const base = createInitialState();
  return {
    ...base,
    ...raw,
    profiles: {
      en: { ...base.profiles.en, ...(raw.profiles?.en ?? {}) },
      'pt-BR': { ...base.profiles['pt-BR'], ...(raw.profiles?.['pt-BR'] ?? {}) },
      arz: { ...base.profiles.arz, ...(raw.profiles?.arz ?? {}) },
    },
    progress: raw.progress ?? {},
    customRules: raw.customRules ?? [],
    customExercises: raw.customExercises ?? [],
    attempts: (raw.attempts ?? []).slice(-300),
  };
}

export function todayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
