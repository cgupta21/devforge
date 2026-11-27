/**
 * DevForge Storage Helper
 * Provides safe localStorage access with error handling for quota and private mode.
 */

export function storageRead(key, fallback) {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

export function storageSave(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Quota exceeded or storage restricted
    return false;
  }
}
