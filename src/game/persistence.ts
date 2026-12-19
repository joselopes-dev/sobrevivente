import { GameSettings, SaveData } from './types';

const SAVE_KEY = 'ecos_da_mata_save_v1';
const SAVE_BACKUP_KEY = 'ecos_da_mata_save_v1_backup';
const IDB_NAME = 'ecos_da_mata_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'primary';

export const DEFAULT_SETTINGS: GameSettings = {
  audioEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  mouseSensitivity: 1.0,
  graphicsQuality: 'alta',
  showMobileControls: 'auto',
  invertY: false,
};

export function createInitialSave(): SaveData {
  return {
    version: 1,
    currentChapter: 1,
    unlockedChapter: 1,
    completedChapters: [],
    inventory: {
      tecido: 1,
      alimento: 1,
      agua: 1,
    },
    maxSlots: 20,
    equipped: 'mao',
    stats: {
      health: 72,
      hunger: 76,
      thirst: 68,
      energy: 82,
      sleep: 85,
      temperature: 36.8,
      poisoned: 0,
      injured: 28,
      wetness: 0,
    },
    skills: {
      resistencia: 1,
      percepcao: 1,
      agilidade: 1,
      sobrevivencia: 1,
      xp: 0,
      skillPoints: 0,
    },
    discoveredDocs: [],
    settings: { ...DEFAULT_SETTINGS },
    totalPlaySeconds: 0,
    bestChapterTimes: {},
    savedAt: new Date().toISOString(),
  };
}

function isValidSaveData(candidate: unknown): candidate is SaveData {
  if (!candidate || typeof candidate !== 'object') return false;
  const s = candidate as Partial<SaveData>;
  if (typeof s.currentChapter !== 'number' || !Number.isFinite(s.currentChapter)) return false;
  if (s.currentChapter < 1 || s.currentChapter > 10) return false;
  if (typeof s.unlockedChapter === 'number' && (s.unlockedChapter < 1 || s.unlockedChapter > 10)) return false;
  if (!s.inventory || typeof s.inventory !== 'object') return false;
  if (!s.stats || typeof s.stats !== 'object') return false;
  return true;
}

function normalizeSave(parsed: Partial<SaveData>): SaveData {
  const base = createInitialSave();
  return {
    ...base,
    ...parsed,
    currentChapter: Math.max(1, Math.min(10, Math.round(parsed.currentChapter ?? 1))),
    unlockedChapter: Math.max(1, Math.min(10, Math.round(parsed.unlockedChapter ?? 1))),
    maxSlots: Math.max(20, Math.round(parsed.maxSlots ?? 20)),
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    stats: { ...base.stats, ...(parsed.stats || {}) },
    skills: { ...base.skills, ...(parsed.skills || {}) },
    inventory: { ...(parsed.inventory || {}) },
    completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters : [],
    discoveredDocs: Array.isArray(parsed.discoveredDocs) ? parsed.discoveredDocs : [],
    bestChapterTimes: parsed.bestChapterTimes || {},
  };
}

function readFromKey(key: string): SaveData | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidSaveData(parsed)) return null;
    return normalizeSave(parsed);
  } catch {
    return null;
  }
}

function openSaveDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mirrorSaveToIndexedDB(save: SaveData): Promise<void> {
  const db = await openSaveDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(save, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IDB errors
  } finally {
    db.close();
  }
}

async function clearIndexedDBSave(): Promise<void> {
  const db = await openSaveDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  } finally {
    db.close();
  }
}

/**
 * Restores save from IndexedDB mirror if localStorage was cleared or corrupted.
 * Never overwrites a valid newer localStorage save.
 */
export async function restoreSaveFromBackupStore(): Promise<SaveData | null> {
  const local = loadSave();
  if (local) return local;
  const db = await openSaveDB();
  if (!db) return null;
  try {
    const recovered = await new Promise<SaveData | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        if (isValidSaveData(req.result)) {
          resolve(normalizeSave(req.result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
    if (recovered) {
      writeSave(recovered);
      return recovered;
    }
    return null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export function loadSave(): SaveData | null {
  const primary = readFromKey(SAVE_KEY);
  if (primary) return primary;
  // Recover from backup if primary was corrupted or missing
  const backup = readFromKey(SAVE_BACKUP_KEY);
  if (backup) {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(backup));
    } catch {
      // ignore
    }
    return backup;
  }
  return null;
}

export function writeSave(save: SaveData): void {
  // Never overwrite a valid save with empty or corrupted data
  if (!isValidSaveData(save)) {
    return;
  }
  try {
    const next: SaveData = {
      ...normalizeSave(save),
      savedAt: new Date().toISOString(),
    };
    const prevRaw = window.localStorage.getItem(SAVE_KEY);
    if (prevRaw) {
      try {
        const prevParsed: unknown = JSON.parse(prevRaw);
        if (isValidSaveData(prevParsed)) {
          window.localStorage.setItem(SAVE_BACKUP_KEY, prevRaw);
        }
      } catch {
        // do not rotate corrupted data into backup
      }
    }
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    void mirrorSaveToIndexedDB(next);
  } catch {
    // ignore storage quota errors
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(SAVE_BACKUP_KEY);
    void clearIndexedDBSave();
  } catch {
    // ignore
  }
}
