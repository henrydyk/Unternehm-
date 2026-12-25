import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Profile picture only (Tim's wish): camera, photo library or files. Proof
 * posts stay live-camera only, there is no picker anywhere in the post flow.
 */
export type AvatarSource = 'camera' | 'library' | 'files';

export type AvatarPick = { status: 'picked'; uri: string } | { status: 'canceled' } | { status: 'denied' };

/** Square, 512 px, JPEG: small enough for the 1 MB bucket limit and fast lists. */
const SIZE = 512;

async function pickRaw(source: AvatarSource): Promise<AvatarPick> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied' };
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    return result.canceled || !result.assets[0]
      ? { status: 'canceled' }
      : { status: 'picked', uri: result.assets[0].uri };
  }
  if (source === 'library') {
    // Asked up front so the dialog does not come after the choice (Expo docs).
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted && !permission.canAskAgain) return { status: 'denied' };
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    return result.canceled || !result.assets[0]
      ? { status: 'canceled' }
      : { status: 'picked', uri: result.assets[0].uri };
  }
  const result = await DocumentPicker.getDocumentAsync({
    type: 'image/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
  return result.canceled || !result.assets[0]
    ? { status: 'canceled' }
    : { status: 'picked', uri: result.assets[0].uri };
}

/** Cuts the middle square and scales it to SIZE (files come uncropped). */
async function toSquareJpeg(uri: string): Promise<string> {
  const original = await ImageManipulator.manipulate(uri, { maxWidth: 2048, maxHeight: 2048 }).renderAsync();
  const side = Math.min(original.width, original.height);
  const image = await ImageManipulator.manipulate(uri, { maxWidth: 2048, maxHeight: 2048 })
    .crop({
      originX: Math.floor((original.width - side) / 2),
      originY: Math.floor((original.height - side) / 2),
      width: side,
      height: side,
    })
    .resize({ width: Math.min(SIZE, side), height: Math.min(SIZE, side) })
    .renderAsync();
  const web = Platform.OS === 'web';
  // The browser preview keeps photos as data URIs (localStorage), the phone as files.
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: web });
  return web && saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : saved.uri;
}

export async function pickAvatar(source: AvatarSource): Promise<AvatarPick> {
  const picked = await pickRaw(source);
  if (picked.status !== 'picked') return picked;
  return { status: 'picked', uri: await toSquareJpeg(picked.uri) };
}
