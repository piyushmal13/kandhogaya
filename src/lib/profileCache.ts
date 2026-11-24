import { del, get, set } from "idb-keyval";

/**
 * Small IndexedDB cache for non-authoritative UI profile data.
 * This is not secure storage: browser-side data and code are accessible to the user.
 * Authorization and entitlements must always be revalidated by trusted server APIs.
 */
export async function getCachedItem<T>(key: string): Promise<T | null> {
  try {
    return (await get<T>(key)) ?? null;
  } catch (error) {
    console.warn(`Profile cache read failed for ${key}`, error);
    return null;
  }
}

export async function setCachedItem<T>(key: string, value: T): Promise<void> {
  try {
    await set(key, value);
  } catch (error) {
    console.warn(`Profile cache write failed for ${key}`, error);
  }
}

export async function removeCachedItem(key: string): Promise<void> {
  try {
    await del(key);
  } catch (error) {
    console.warn(`Profile cache cleanup failed for ${key}`, error);
  }
}
