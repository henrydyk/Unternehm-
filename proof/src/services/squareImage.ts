import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

/**
 * Cuts the middle square and scales it to `size` px JPEG: profile pictures and
 * live reaction selfies (small enough for the 1 MB buckets and fast lists).
 * The browser preview gets a data URI (it keeps photos in localStorage), the phone a file.
 */
export async function toSquareJpeg(uri: string, size = 512): Promise<string> {
  const original = await ImageManipulator.manipulate(uri, { maxWidth: 2048, maxHeight: 2048 }).renderAsync();
  const side = Math.min(original.width, original.height);
  const image = await ImageManipulator.manipulate(uri, { maxWidth: 2048, maxHeight: 2048 })
    .crop({
      originX: Math.floor((original.width - side) / 2),
      originY: Math.floor((original.height - side) / 2),
      width: side,
      height: side,
    })
    .resize({ width: Math.min(size, side), height: Math.min(size, side) })
    .renderAsync();
  const web = Platform.OS === 'web';
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: web });
  return web && saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : saved.uri;
}
