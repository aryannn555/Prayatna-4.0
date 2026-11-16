/**
 * IndexedDB offline storage & synchronization queue for judge scoring.
 * Works seamlessly with Supabase RLS and handles intermittent network drops.
 */

export interface LocalScoreEntry {
  value: number;
  comment?: string;
}

export interface JudgeDraftRecord {
  key: string; // `${judgeId}:${roundId}:${teamId}`
  judgeId: string;
  roundId: string;
  teamId: string;
  scores: Record<string, LocalScoreEntry>;
  updatedAt: number;
  syncPending: boolean;
}

const DB_NAME = 'prayatna_judge_db';
const STORE_NAME = 'drafts';
const DB_VERSION = 1;

function openDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Save draft scores locally in IndexedDB (with localStorage fallback).
 */
export async function saveDraftLocally(draft: JudgeDraftRecord): Promise<void> {
  const db = await openDB();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(draft);
        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          fallbackSave(draft);
          resolve();
        };
      } catch {
        fallbackSave(draft);
        resolve();
      }
    });
  } else {
    fallbackSave(draft);
  }
}

/**
 * Retrieve saved draft from local storage.
 */
export async function getDraftLocally(
  judgeId: string,
  roundId: string,
  teamId: string
): Promise<JudgeDraftRecord | null> {
  const key = `${judgeId}:${roundId}:${teamId}`;
  const db = await openDB();

  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || fallbackGet(key));
        req.onerror = () => resolve(fallbackGet(key));
      } catch {
        resolve(fallbackGet(key));
      }
    });
  }

  return fallbackGet(key);
}

/**
 * Get all drafts marked as syncPending: true
 */
export async function getAllPendingDrafts(): Promise<JudgeDraftRecord[]> {
  const db = await openDB();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const list: JudgeDraftRecord[] = req.result || [];
          resolve(list.filter((d) => d.syncPending));
        };
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  // Fallback check
  try {
    const results: JudgeDraftRecord[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith('prayatna_draft:')) {
        const item = JSON.parse(localStorage.getItem(k) || '{}');
        if (item.syncPending) results.push(item);
      }
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Mark a draft as successfully synced
 */
export async function markDraftSynced(key: string): Promise<void> {
  const db = await openDB();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result) {
            req.result.syncPending = false;
            store.put(req.result);
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  try {
    const raw = localStorage.getItem(`prayatna_draft:${key}`);
    if (raw) {
      const item = JSON.parse(raw);
      item.syncPending = false;
      localStorage.setItem(`prayatna_draft:${key}`, JSON.stringify(item));
    }
  } catch {
    // ignore
  }
}

// Fallback implementations
function fallbackSave(draft: JudgeDraftRecord) {
  try {
    localStorage.setItem(
      `prayatna_draft:${draft.key}`,
      JSON.stringify(draft)
    );
  } catch {
    // storage may be full or blocked
  }
}

function fallbackGet(key: string): JudgeDraftRecord | null {
  try {
    const raw = localStorage.getItem(`prayatna_draft:${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
