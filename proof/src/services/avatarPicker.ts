import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { toSquareJpeg } from './squareImage';

/**
 * Profile picture only (Tim's wish): camera, photo library or files. Proof
 * posts stay live-camera only, there is no picker anywhere in the post flow.
 */
export type AvatarSource = 'camera' | 'library' | 'files';

export type AvatarPick = { status: 'picked'; uri: string } | { status: 'canceled' } | { status: 'denied' };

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

export async function pickAvatar(source: AvatarSource): Promise<AvatarPick> {
  const picked = await pickRaw(source);
  if (picked.status !== 'picked') return picked;
  // Files come uncropped: always the middle square, 512 px.
  return { status: 'picked', uri: await toSquareJpeg(picked.uri) };
}
