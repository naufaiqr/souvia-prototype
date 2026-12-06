import { createSeedData } from './seed.ts';
import type { AppData } from './types.ts';

export const STORAGE_KEY = 'souvia-prototype-data';
export const STORAGE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface StorageEnvelope {
  version: number;
  data: AppData;
}

export class DataStorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'DataStorageError';
  }
}

function browserStorage(): StorageLike | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch (error) {
    throw new DataStorageError('Penyimpanan browser tidak dapat diakses.', { cause: error });
  }
}

function assertData(value: unknown): asserts value is AppData {
  if (!value || typeof value !== 'object') throw new DataStorageError('Data tersimpan tidak valid.');
  const data = value as Partial<AppData>;
  if (!Array.isArray(data.tasks) || !Array.isArray(data.people) || !Array.isArray(data.leads) || !Array.isArray(data.deals) || typeof data.updatedAt !== 'string') {
    throw new DataStorageError('Data tersimpan tidak valid atau versinya tidak cocok.');
  }
}

export function loadData(storage?: StorageLike, now = new Date()): AppData {
  const target = storage ?? browserStorage();
  if (!target) return createSeedData(now);
  let raw: string | null;
  try {
    raw = target.getItem(STORAGE_KEY);
  } catch (error) {
    throw new DataStorageError('Gagal membaca data lokal.', { cause: error });
  }
  if (raw === null) return createSeedData(now);
  try {
    const envelope = JSON.parse(raw) as StorageEnvelope;
    if (envelope.version !== STORAGE_VERSION) throw new DataStorageError('Versi data lokal belum didukung; reset data contoh untuk memulai ulang.');
    assertData(envelope.data);
    return envelope.data;
  } catch (error) {
    if (error instanceof DataStorageError) throw error;
    throw new DataStorageError('Data lokal tidak dapat dibaca; data asli tetap tersimpan.', { cause: error });
  }
}

export function saveData(data: AppData, storage?: StorageLike): AppData {
  const target = storage ?? browserStorage();
  if (!target) throw new DataStorageError('Penyimpanan lokal hanya tersedia di browser.');
  assertData(data);
  try {
    target.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, data } satisfies StorageEnvelope));
    return data;
  } catch (error) {
    if (error instanceof DataStorageError) throw error;
    throw new DataStorageError('Gagal menyimpan perubahan di browser.', { cause: error });
  }
}

export function resetData(storage?: StorageLike, now = new Date()): AppData {
  const data = createSeedData(now);
  if (storage || typeof window !== 'undefined') saveData(data, storage);
  return data;
}
