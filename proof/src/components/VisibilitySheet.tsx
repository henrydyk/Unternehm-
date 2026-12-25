import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dataStore } from '@/data';
import { POST_VISIBILITIES, type Post } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

import { Sheet } from './Sheet';
import { VISIBILITY_ICONS } from './VisibilityPicker';

interface VisibilitySheetProps {
  /** An own post; null closes the sheet. */
  post: Pick<Post, 'id' | 'visibility'> | null;
  onClose: () => void;
  /** After a change: the caller reloads. */
  onChanged: () => void;
}

/** Changes who sees one of my posts. */
export function VisibilitySheet({ post, onClose, onChanged }: VisibilitySheetProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const choose = async (visibility: Post['visibility']) => {
    if (!post) return;
    if (visibility === post.visibility) {
      onClose();
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await dataStore.setPostVisibility(post.id, visibility);
      onChanged();
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={post !== null} onClose={onClose} title={t.visibility.title}>
      {POST_VISIBILITIES.map((option) => {
        const selected = option === post?.visibility;
        return (
          <Pressable
            key={option}
            onPress={() => void choose(option)}
            disabled={busy}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled: busy }}
            testID={`visibility-sheet-${option}`}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <Ionicons name={VISIBILITY_ICONS[option]} size={22} color={selected ? colors.accent : colors.text} />
            <View style={styles.text}>
              <Text style={[type.bodyBold, { color: selected ? colors.accent : colors.text }]}>
                {t.visibility.options[option]}
              </Text>
              <Text style={[type.caption, styles.hint]}>{t.visibility.hints[option]}</Text>
            </View>
            {selected ? <Ionicons name="checkmark" size={22} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
      {failed ? <Text style={[type.caption, styles.error]}>{t.visibility.failed}</Text> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  pressed: { backgroundColor: colors.surfaceAlt },
  text: { flex: 1, gap: 2 },
  hint: { color: colors.textMuted },
  error: { color: colors.danger, marginTop: spacing.sm },
});
