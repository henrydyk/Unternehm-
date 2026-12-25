import { Platform } from 'react-native';

import { t } from '@/i18n';
import type { AvatarSource } from '@/services/avatarPicker';

import { Sheet, SheetAction } from './Sheet';

export type AvatarChoice = AvatarSource | 'remove';

interface AvatarSheetProps {
  visible: boolean;
  hasAvatar: boolean;
  onClose: () => void;
  onChoose: (choice: AvatarChoice) => void;
}

/** Camera, photo library or files for the profile picture (not for proofs). */
export function AvatarSheet({ visible, hasAvatar, onClose, onChoose }: AvatarSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t.avatar.title} message={t.avatar.hint}>
      <SheetAction label={t.avatar.camera} icon="camera-outline" onPress={() => onChoose('camera')} />
      <SheetAction label={t.avatar.library} icon="images-outline" onPress={() => onChoose('library')} />
      {/* In the browser, the gallery already is the file dialog. */}
      {Platform.OS !== 'web' ? (
        <SheetAction label={t.avatar.files} icon="folder-outline" onPress={() => onChoose('files')} />
      ) : null}
      {hasAvatar ? (
        <SheetAction label={t.avatar.remove} icon="trash-outline" destructive onPress={() => onChoose('remove')} />
      ) : null}
    </Sheet>
  );
}
