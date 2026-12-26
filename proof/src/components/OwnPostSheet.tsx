import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { POST_VISIBILITIES, type Post } from '@/data/types';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { colors, radius, spacing, type } from '@/theme';

import { Sheet } from './Sheet';
import { VISIBILITY_ICONS } from './VisibilityPicker';

interface OwnPostSheetProps {
  /** An own post; null closes the sheet. */
  post: Pick<Post, 'id' | 'visibility'> | null;
  onClose: () => void;
  /** After a change: the caller reloads. */
  onChanged: () => void;
}

/** One of my posts: share it as a story, or change who sees it. */
export function OwnPostSheet({ post, onClose, onChanged }: OwnPostSheetProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);

  const choose = async (visibility: Post['visibility']) => {
    if (!post) return;
    if (visibility === post.visibility) {
      onClose();
      return;
    }
    setBusy(true);
    setFailed(null);
    try {
      await dataStore.setPostVisibility(post.id, visibility);
      onChanged();
      onClose();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={post !== null} onClose={onClose} title={t.ownPost.title}>
      <Pressable
        onPress={() => {
          if (!post) return;
          onClose();
          router.push({
            pathname: '/share/[postId]',
            params: { postId: post.id },
          });
        }}
        accessibilityRole="button"
        testID="own-post-share"
        style={({ pressed }) => [styles.option, pressed && styles.pressed]}
      >
        <Ionicons name="share-social-outline" size={22} color={colors.text} />
        <View style={styles.text}>
          <Text style={[type.bodyBold, styles.plain]}>{t.share.open}</Text>
          <Text style={[type.caption, styles.hint]}>{t.share.openHint}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Pressable>
      <Text style={[type.section, styles.section, { color: colors.text }]}>{t.visibility.title}</Text>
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
            <Ionicons name={VISIBILITY_ICONS[option]} size={22} color={colors.text} />
            <View style={styles.text}>
              <Text style={[type.bodyBold, { color: colors.text }]}>
                {t.visibility.options[option]}
              </Text>
              <Text style={[type.caption, styles.hint]}>{t.visibility.hints[option]}</Text>
            </View>
            {selected ? <Ionicons name="checkmark-circle" size={22} color={colors.text} /> : null}
          </Pressable>
        );
      })}
      {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.visibility.failed)}</Text> : null}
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
  plain: { color: colors.text },
  section: { marginTop: spacing.md, marginBottom: spacing.xs },
  error: { color: colors.danger, marginTop: spacing.sm },
});
