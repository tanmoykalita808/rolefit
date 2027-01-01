import {
  MAX_TRACK_RESUMES,
  type StoredResume,
  inferDefaultTrackLabel,
  makeTrackResumeId,
} from '../types/v3';

const DB_NAME = 'rolefit_db_v3';
const DB_VERSION = 2;
const STORE_NAME = 'resumes';

function openResumeDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open local resume library.'));
  });
}

function normalizeResumeRecord(raw: unknown): StoredResume | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<StoredResume>;
  if (!obj.bytes || !obj.filename) return null;
  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : makeTrackResumeId(),
    filename: obj.filename,
    trackLabel:
      typeof obj.trackLabel === 'string' && obj.trackLabel.trim()
        ? obj.trackLabel.trim()
        : inferDefaultTrackLabel(obj.filename),
    mimeType: obj.mimeType || 'application/pdf',
    size: typeof obj.size === 'number' ? obj.size : obj.bytes.byteLength,
    extractedText: typeof obj.extractedText === 'string' ? obj.extractedText : '',
    extractionMethod: obj.extractionMethod || 'pdfjs',
    pageCount: obj.pageCount,
    updatedAt: obj.updatedAt || new Date().toISOString(),
    bytes: obj.bytes,
  };
}

export async function loadAllResumes(): Promise<StoredResume[]> {
  try {
    const db = await openResumeDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => {
        db.close();
        const rows = Array.isArray(request.result) ? request.result : [];
        const normalized = rows
          .map(normalizeResumeRecord)
          .filter((item): item is StoredResume => item !== null)
          .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
          .slice(0, MAX_TRACK_RESUMES);
        resolve(normalized);
      };
      request.onerror = () => {
        db.close();
        reject(request.error ?? new Error('Could not load saved resumes.'));
      };
    });
  } catch {
    return [];
  }
}

export async function saveResumeTrack(resume: StoredResume): Promise<void> {
  const db = await openResumeDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(resume);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Could not save resume in IndexedDB.'));
    };
  });
}

export async function deleteResumeTrack(id: string): Promise<void> {
  const db = await openResumeDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Could not delete resume from IndexedDB.'));
    };
  });
}

export async function updateResumeTrackLabel(
  id: string,
  trackLabel: string,
): Promise<StoredResume | null> {
  const cleanLabel = trackLabel.trim().slice(0, 40);
  if (!cleanLabel) return null;
  const db = await openResumeDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    let updated: StoredResume | null = null;

    getReq.onsuccess = () => {
      const existing = normalizeResumeRecord(getReq.result);
      if (!existing) return;
      updated = { ...existing, trackLabel: cleanLabel };
      store.put(updated);
    };
    tx.oncomplete = () => {
      db.close();
      resolve(updated);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Could not rename resume track.'));
    };
  });
}

export async function clearAllResumes(): Promise<void> {
  try {
    const db = await openResumeDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('Could not clear saved resumes.'));
      };
    });
  } catch {
    // Ignore when IndexedDB is restricted
  }
}
