export type StorageErrorReason = "disabled" | "quota";

export const STORAGE_ERROR_EVENT = "proofum-storage-error";

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

function notifyStorageError(reason: StorageErrorReason) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent<{ reason: StorageErrorReason }>(STORAGE_ERROR_EVENT, {
        detail: { reason },
      })
    );
  } catch {
    // Ignore event dispatch failure in restricted environments
  }
}

export function probeLocalStorage(): { ok: boolean; reason?: StorageErrorReason } {
  if (typeof window === "undefined") return { ok: true };
  try {
    const testKey = "__proofum_storage_probe__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: isQuotaError(err) ? "quota" : "disabled" };
  }
}

export const safeStorage = {
  get length(): number {
    if (typeof window === "undefined") return 0;
    try {
      return window.localStorage.length;
    } catch {
      notifyStorageError("disabled");
      return 0;
    }
  },
  key(index: number): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.key(index);
    } catch {
      notifyStorageError("disabled");
      return null;
    }
  },
  getItem(key: string): string | null {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      notifyStorageError("disabled");
      return null;
    }
  },
  setItem(key: string, value: string): boolean {
    if (typeof window === "undefined") return false;
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      notifyStorageError(isQuotaError(err) ? "quota" : "disabled");
      return false;
    }
  },
  removeItem(key: string): boolean {
    if (typeof window === "undefined") return false;
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch {
      notifyStorageError("disabled");
      return false;
    }
  },
};
