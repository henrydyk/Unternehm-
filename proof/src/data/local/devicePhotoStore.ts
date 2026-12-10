import { Directory, File, Paths } from 'expo-file-system';

import type { PhotoStore } from '../photos';

/**
 * iOS/Android: photos live in the app's document directory under proofs/.
 * The camera only gives a temporary cache file, so it is copied here.
 */
const ROOT = 'proofs';

function fileFor(path: string): File {
  return new File(Paths.document, ROOT, ...path.split('/'));
}

export const devicePhotoStore: PhotoStore = {
  async save(path, sourceUri) {
    const target = fileFor(path);
    target.parentDirectory.create({ intermediates: true, idempotent: true });
    await new File(sourceUri).copy(target, { overwrite: true });
  },

  uri(path) {
    return fileFor(path).uri;
  },

  async remove(paths) {
    const folders = new Set<string>();
    for (const path of paths) {
      const file = fileFor(path);
      if (file.exists) file.delete();
      folders.add(file.parentDirectory.uri);
    }
    // Drop the then empty post folders (<userId>/<postId>/).
    for (const uri of folders) {
      const folder = new Directory(uri);
      if (folder.exists && folder.list().length === 0) folder.delete();
    }
  },
};
