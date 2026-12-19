export interface OfflineAssetEntry {
  url: string;
  size: number;
  essential: boolean;
}

export interface OfflineManifest {
  version: string;
  builtAt: string;
  totalFiles: number;
  totalBytes: number;
  files: OfflineAssetEntry[];
}

export type PrepStatus = 'checking' | 'downloading' | 'ready' | 'interrupted' | 'error';

export interface OfflinePrepState {
  status: PrepStatus;
  version: string;
  percent: number;
  cachedFiles: number;
  totalFiles: number;
  cachedBytes: number;
  totalBytes: number;
  storageUsedBytes: number | null;
  storageQuotaBytes: number | null;
  missingFiles: string[];
  errorMessage: string | null;
  isFirstRun: boolean;
}

export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.3.0';
const OFFLINE_CACHE_PREFIX = 'ecos-da-mata-offline-v';
const RUNTIME_CACHE_PREFIX = 'ecos-da-mata-runtime-v';
export const OFFLINE_CACHE_NAME = `${OFFLINE_CACHE_PREFIX}${APP_VERSION}`;
const READY_KEY = 'ecos_da_mata_offline_ready_v1';

interface ReadyMarker {
  version: string;
  totalFiles: number;
  cachedFiles: number;
  verifiedAt: string;
}

// Fallback core asset list used when running against the Vite dev server
// (where dist/offline-manifest.json has not been emitted yet).
const DEV_FALLBACK_FILES: OfflineAssetEntry[] = [
  { url: '/', size: 2048, essential: true },
  { url: '/icon.svg', size: 549, essential: true },
  { url: '/favicon.png', size: 5777, essential: true },
  { url: '/apple-touch-icon.png', size: 46674, essential: true },
  { url: '/pwa-192x192.png', size: 53343, essential: true },
  { url: '/pwa-512x512.png', size: 367272, essential: true },
  { url: '/pwa-maskable-512x512.png', size: 231328, essential: true },
  { url: '/src/assets/images/amazon_crash_backdrop_1797698848852.jpg', size: 1012630, essential: true },
  { url: '/src/assets/images/amazon_myth_twilight_1797698850010.jpg', size: 970020, essential: true },
  { url: '/src/assets/images/amazon_rescue_dawn_1797698849583.jpg', size: 834253, essential: true },
];

let activeDownloadPromise: Promise<OfflinePrepState> | null = null;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function readReadyMarker(): ReadyMarker | null {
  try {
    const raw = window.localStorage.getItem(READY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ReadyMarker;
    if (!parsed || typeof parsed.version !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeReadyMarker(totalFiles: number, cachedFiles: number): void {
  try {
    const marker: ReadyMarker = {
      version: APP_VERSION,
      totalFiles,
      cachedFiles,
      verifiedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(READY_KEY, JSON.stringify(marker));
  } catch {
    // ignore quota errors
  }
}

export async function getStorageEstimate(): Promise<{ used: number | null; quota: number | null }> {
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      return {
        used: typeof est.usage === 'number' ? est.usage : null,
        quota: typeof est.quota === 'number' ? est.quota : null,
      };
    }
  } catch {
    // ignore
  }
  return { used: null, quota: null };
}

export async function loadOfflineManifest(): Promise<OfflineManifest> {
  // Always try network first when online, falling back to cached manifest offline
  const tryFetch = async (): Promise<OfflineManifest | null> => {
    try {
      const res = await fetch('/offline-manifest.json', { cache: 'no-store' });
      if (!res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('json')) return null;
      const data = (await res.json()) as OfflineManifest;
      if (!data || !Array.isArray(data.files) || data.files.length === 0) return null;
      // Store manifest in offline cache for offline boot verification
      if ('caches' in window) {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        await cache.put('/offline-manifest.json', new Response(JSON.stringify(data), {
          headers: { 'Content-Type': 'application/json' },
        }));
      }
      return data;
    } catch {
      return null;
    }
  };

  if (navigator.onLine) {
    const fresh = await tryFetch();
    if (fresh) return fresh;
  }

  if ('caches' in window) {
    try {
      const cached = await caches.match('/offline-manifest.json');
      if (cached) {
        const data = (await cached.json()) as OfflineManifest;
        if (data && Array.isArray(data.files) && data.files.length > 0) return data;
      }
    } catch {
      // ignore
    }
  }

  const totalBytes = DEV_FALLBACK_FILES.reduce((sum, f) => sum + f.size, 0);
  return {
    version: APP_VERSION,
    builtAt: new Date().toISOString(),
    totalFiles: DEV_FALLBACK_FILES.length,
    totalBytes,
    files: DEV_FALLBACK_FILES,
  };
}

/**
 * Checks whether all essential files are already available in Cache Storage
 * without re-downloading anything.
 */
export async function checkOfflineReadiness(): Promise<OfflinePrepState> {
  const marker = readReadyMarker();
  const isFirstRun = !marker;

  if (!('caches' in window)) {
    return {
      status: 'error',
      version: APP_VERSION,
      percent: 0,
      cachedFiles: 0,
      totalFiles: 0,
      cachedBytes: 0,
      totalBytes: 0,
      storageUsedBytes: null,
      storageQuotaBytes: null,
      missingFiles: [],
      errorMessage: 'Este navegador não oferece suporte ao armazenamento offline (Cache API).',
      isFirstRun,
    };
  }

  const manifest = await loadOfflineManifest();
  const cache = await caches.open(OFFLINE_CACHE_NAME);
  let cachedFiles = 0;
  let cachedBytes = 0;
  const missingFiles: string[] = [];

  for (const file of manifest.files) {
    const match = (await cache.match(file.url)) || (await caches.match(file.url));
    if (match) {
      cachedFiles++;
      cachedBytes += file.size;
    } else {
      missingFiles.push(file.url);
    }
  }

  const est = await getStorageEstimate();
  const totalFiles = manifest.files.length;
  const totalBytes = manifest.totalBytes || manifest.files.reduce((s, f) => s + f.size, 0);
  const percent = totalFiles > 0 ? Math.round((cachedFiles / totalFiles) * 100) : 100;
  const allReady = missingFiles.length === 0;

  if (allReady) {
    writeReadyMarker(totalFiles, cachedFiles);
  }

  return {
    status: allReady ? 'ready' : navigator.onLine ? 'checking' : 'interrupted',
    version: manifest.version || APP_VERSION,
    percent,
    cachedFiles,
    totalFiles,
    cachedBytes,
    totalBytes,
    storageUsedBytes: est.used,
    storageQuotaBytes: est.quota,
    missingFiles,
    errorMessage: allReady
      ? null
      : navigator.onLine
      ? null
      : 'Sem conexão para concluir o preparo dos arquivos restantes.',
    isFirstRun,
  };
}

/**
 * Downloads and verifies all missing offline resources into Cache Storage.
 * Deduplicates concurrent calls and resumes cleanly without re-downloading cached files.
 */
export function prepareOfflineAssets(
  onProgress: (state: OfflinePrepState) => void
): Promise<OfflinePrepState> {
  if (activeDownloadPromise) {
    return activeDownloadPromise;
  }

  activeDownloadPromise = (async (): Promise<OfflinePrepState> => {
    const marker = readReadyMarker();
    const isFirstRun = !marker;

    if (!('caches' in window)) {
      const errState: OfflinePrepState = {
        status: 'error',
        version: APP_VERSION,
        percent: 0,
        cachedFiles: 0,
        totalFiles: 0,
        cachedBytes: 0,
        totalBytes: 0,
        storageUsedBytes: null,
        storageQuotaBytes: null,
        missingFiles: [],
        errorMessage: 'Armazenamento offline (Cache API) indisponível neste navegador.',
        isFirstRun,
      };
      onProgress(errState);
      return errState;
    }

    const manifest = await loadOfflineManifest();
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const totalFiles = manifest.files.length;
    const totalBytes = manifest.totalBytes || manifest.files.reduce((s, f) => s + f.size, 0);

    let cachedFiles = 0;
    let cachedBytes = 0;
    const toDownload: OfflineAssetEntry[] = [];

    // First pass: keep already-cached files (supports resuming interrupted downloads)
    for (const file of manifest.files) {
      const existing = (await cache.match(file.url)) || (await caches.match(file.url));
      if (existing) {
        // Ensure it is mirrored into our versioned offline cache for fast verification
        if (!(await cache.match(file.url))) {
          try {
            await cache.put(file.url, existing.clone());
          } catch {
            // ignore clone edge case
          }
        }
        cachedFiles++;
        cachedBytes += file.size;
      } else {
        toDownload.push(file);
      }
    }

    const emit = async (status: PrepStatus, missingFiles: string[], errorMessage: string | null) => {
      const est = await getStorageEstimate();
      const state: OfflinePrepState = {
        status,
        version: manifest.version || APP_VERSION,
        percent: totalFiles > 0 ? Math.min(100, Math.round((cachedFiles / totalFiles) * 100)) : 100,
        cachedFiles,
        totalFiles,
        cachedBytes,
        totalBytes,
        storageUsedBytes: est.used,
        storageQuotaBytes: est.quota,
        missingFiles,
        errorMessage,
        isFirstRun,
      };
      onProgress(state);
      return state;
    };

    if (toDownload.length === 0) {
      writeReadyMarker(totalFiles, cachedFiles);
      return emit('ready', [], null);
    }

    await emit('downloading', toDownload.map((f) => f.url), null);

    const missingFiles: string[] = [];
    for (const file of toDownload) {
      if (!navigator.onLine) {
        missingFiles.push(file.url);
        continue;
      }
      try {
        const res = await fetch(file.url, { cache: 'reload' });
        if (!res.ok) {
          missingFiles.push(file.url);
        } else {
          await cache.put(file.url, res.clone());
          cachedFiles++;
          cachedBytes += file.size;
        }
      } catch {
        missingFiles.push(file.url);
      }
      await emit('downloading', missingFiles, null);
    }

    if (missingFiles.length === 0) {
      writeReadyMarker(totalFiles, cachedFiles);
      return emit('ready', [], null);
    }

    return emit(
      'interrupted',
      missingFiles,
      navigator.onLine
        ? `Não foi possível preparar ${missingFiles.length} arquivo(s). Tente continuar.`
        : 'Conexão interrompida. Os arquivos já salvos foram mantidos — continue quando reconectar.'
    );
  })().finally(() => {
    activeDownloadPromise = null;
  });

  return activeDownloadPromise;
}

/**
 * Safely cleans outdated Ecos da Mata Cache Storage buckets without touching
 * localStorage or IndexedDB player progress saves.
 */
export async function cleanOldAppCaches(): Promise<number> {
  if (!('caches' in window)) return 0;
  let removed = 0;
  try {
    const keys = await caches.keys();
    for (const key of keys) {
      const isOldOffline = key.startsWith(OFFLINE_CACHE_PREFIX) && key !== OFFLINE_CACHE_NAME;
      const isOldRuntime =
        key.startsWith(RUNTIME_CACHE_PREFIX) && key !== `${RUNTIME_CACHE_PREFIX}${APP_VERSION}`;
      if (isOldOffline || isOldRuntime) {
        const deleted = await caches.delete(key);
        if (deleted) removed++;
      }
    }
  } catch {
    // ignore
  }
  return removed;
}
