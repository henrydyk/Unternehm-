import type { PhotoStore } from '../photos';

/**
 * Browser preview: the camera returns data URIs. They are kept in
 * localStorage (small photos, see the camera screen) and in memory if
 * localStorage is full or blocked.
 */
const memory = new Map<string, string>();
const key = (path: string) => `proof:photo:${path}`;

function storage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export const devicePhotoStore: PhotoStore = {
  async save(path, sourceUri) {
    memory.set(path, sourceUri);
    try {
      storage()?.setItem(key(path), sourceUri);
    } catch {
      // Quota exceeded: the photo stays until the page is reloaded.
    }
  },

  uri(path) {
    const cached = memory.get(path);
    if (cached) return cached;
    try {
      return storage()?.getItem(key(path)) ?? '';
    } catch {
      return '';
    }
  },

  async remove(paths) {
    for (const path of paths) {
      memory.delete(path);
      try {
        storage()?.removeItem(key(path));
      } catch {
        // ignore
      }
    }
  },
};
