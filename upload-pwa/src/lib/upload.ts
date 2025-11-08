import axios from 'axios';
import { openDB, DBSchema, IDBPDatabase } from 'idb';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

interface UploadQueueItem {
  id: string;
  token: string;
  imageBase64: string;
  timestamp: number;
  attempts: number;
}

interface UploadDB extends DBSchema {
  'upload-queue': {
    key: string;
    value: UploadQueueItem;
  };
}

let db: IDBPDatabase<UploadDB> | null = null;

/**
 * Initialize IndexedDB for offline queue
 */
async function getDB(): Promise<IDBPDatabase<UploadDB>> {
  if (db) return db;

  db = await openDB<UploadDB>('form17c-uploads', 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('upload-queue')) {
        db.createObjectStore('upload-queue', { keyPath: 'id' });
      }
    },
  });

  return db;
}

/**
 * Upload image to server (using JWT token)
 */
export async function uploadImage(
  token: string,
  imageBase64: string,
  userAgent?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await axios.post(
      `${API_URL}/upload`,
      {
        token,
        imageBase64,
        ua: userAgent || navigator.userAgent,
      },
      {
        timeout: 30000, // 30 second timeout
      }
    );

    return { ok: true };
  } catch (error: any) {
    console.error('Upload failed:', error);

    if (error.response) {
      // Server responded with error
      return {
        ok: false,
        error: error.response.data?.message || 'Upload failed',
      };
    } else if (error.request) {
      // No response - likely offline
      return {
        ok: false,
        error: 'No internet connection. Upload will be retried automatically.',
      };
    } else {
      // Other error
      return {
        ok: false,
        error: error.message || 'Upload failed',
      };
    }
  }
}

/**
 * Upload image to server (using booth_uid directly)
 */
export async function uploadImageByBoothUid(
  booth_uid: string,
  imageBase64: string,
  userAgent?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await axios.post(
      `${API_URL}/upload/by-booth`,
      {
        booth_uid,
        imageBase64,
        ua: userAgent || navigator.userAgent,
      },
      {
        timeout: 30000, // 30 second timeout
      }
    );

    return { ok: true };
  } catch (error: any) {
    console.error('Upload failed:', error);

    if (error.response) {
      // Server responded with error
      return {
        ok: false,
        error: error.response.data?.message || 'Upload failed',
      };
    } else if (error.request) {
      // No response - likely offline
      return {
        ok: false,
        error: 'No internet connection. Upload will be retried automatically.',
      };
    } else {
      // Other error
      return {
        ok: false,
        error: error.message || 'Upload failed',
      };
    }
  }
}

/**
 * Add upload to offline queue
 */
export async function queueUpload(token: string, imageBase64: string): Promise<void> {
  const db = await getDB();

  const item: UploadQueueItem = {
    id: `upload-${Date.now()}-${Math.random()}`,
    token,
    imageBase64,
    timestamp: Date.now(),
    attempts: 0,
  };

  await db.add('upload-queue', item);

  // Try to register background sync if available
  if ('serviceWorker' in navigator && 'sync' in (self as any).registration) {
    try {
      const registration = await navigator.serviceWorker.ready;
      await (registration as any).sync.register('sync-uploads');
    } catch (error) {
      console.error('Background sync registration failed:', error);
    }
  }
}

/**
 * Process queued uploads
 */
export async function processQueue(): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  const db = await getDB();
  const items = await db.getAll('upload-queue');

  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  for (const item of items) {
    processed++;

    const result = await uploadImage(item.token, item.imageBase64);

    if (result.ok) {
      // Success - remove from queue
      await db.delete('upload-queue', item.id);
      succeeded++;
    } else {
      // Failed - increment attempts
      item.attempts++;

      if (item.attempts >= 3) {
        // Max attempts reached - remove from queue
        await db.delete('upload-queue', item.id);
        failed++;
      } else {
        // Update attempts count
        await db.put('upload-queue', item);
      }
    }
  }

  return { processed, succeeded, failed };
}

/**
 * Get number of pending uploads
 */
export async function getPendingCount(): Promise<number> {
  const db = await getDB();
  const items = await db.getAll('upload-queue');
  return items.length;
}

/**
 * Clear all pending uploads
 */
export async function clearQueue(): Promise<void> {
  const db = await getDB();
  await db.clear('upload-queue');
}
