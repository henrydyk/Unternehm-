import { SEED_PHOTO_SCHEME } from './seed';

/**
 * Where the photos of proof posts live. Paths are relative and have the same
 * shape as in the Supabase Storage bucket "proofs": <userId>/<postId>/back.jpg
 * (absolute file paths are not stored: on iOS they change with app updates).
 */
export interface PhotoStore {
  /** Copies a freshly captured photo (temporary URI) to `path`. */
  save(path: string, sourceUri: string): Promise<void>;
  /** A URI an <Image> can show. */
  uri(path: string): string;
  remove(paths: string[]): Promise<void>;
}

/** Placeholder photos of the seed (and of the dev "test photos") are not files. */
export function isPlaceholderPhoto(pathOrUri: string): boolean {
  return pathOrUri.startsWith(SEED_PHOTO_SCHEME);
}

/** Keeps photos in memory. For tests, and when nothing else is available. */
export function memoryPhotoStore(): PhotoStore & { files: Map<string, string> } {
  const files = new Map<string, string>();
  return {
    files,
    async save(path, sourceUri) {
      files.set(path, sourceUri);
    },
    uri(path) {
      return files.get(path) ?? '';
    },
    async remove(paths) {
      for (const path of paths) files.delete(path);
    },
  };
}
