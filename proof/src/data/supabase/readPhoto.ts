import { File } from 'expo-file-system';

/** iOS/Android: the camera returns a file URI; expo-file-system reads it like a Blob. */
export async function readPhoto(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}
