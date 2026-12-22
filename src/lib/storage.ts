export type PersistenceState = "granted" | "denied" | "unsupported" | "unknown";

export interface StorageStatus {
  persistence: PersistenceState;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export async function checkAndRequestPersistence(): Promise<PersistenceState> {
  if (typeof navigator === "undefined" || !navigator.storage) {
    return "unsupported";
  }

  try {
    if (typeof navigator.storage.persisted === "function") {
      const alreadyPersisted = await navigator.storage.persisted();
      if (alreadyPersisted) {
        return "granted";
      }
    }

    if (typeof navigator.storage.persist === "function") {
      const granted = await navigator.storage.persist();
      return granted ? "granted" : "denied";
    }

    return "unsupported";
  } catch {
    return "unknown";
  }
}

export async function getStorageStatus(requestPersist = false): Promise<StorageStatus> {
  if (typeof navigator === "undefined" || !navigator.storage) {
    return { persistence: "unsupported", usageBytes: null, quotaBytes: null };
  }

  let persistence: PersistenceState = "unknown";
  try {
    if (requestPersist) {
      persistence = await checkAndRequestPersistence();
    } else if (typeof navigator.storage.persisted === "function") {
      const persisted = await navigator.storage.persisted();
      persistence = persisted ? "granted" : "denied";
    } else {
      persistence = "unsupported";
    }
  } catch {
    persistence = "unknown";
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof navigator.storage.estimate === "function") {
      const estimate = await navigator.storage.estimate();
      usageBytes = typeof estimate.usage === "number" ? estimate.usage : null;
      quotaBytes = typeof estimate.quota === "number" ? estimate.quota : null;
    }
  } catch {
    usageBytes = null;
    quotaBytes = null;
  }

  return { persistence, usageBytes, quotaBytes };
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) {
    return "Unavailable";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}
