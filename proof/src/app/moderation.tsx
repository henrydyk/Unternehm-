import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { ProofPhoto } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet, SheetAction } from '@/components/Sheet';
import { SportIcon } from '@/components/SportIcon';
import { Text } from '@/components/Text';
import { dataStore, DataStoreError } from '@/data';
import type { ModerationAction, ModerationItem } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { formatDuration, formatKm, formatTimeAgo } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';

type Pending = { kind: 'remove' | 'deleteAccount'; item: ModerationItem };

/**
 * Review queue for moderators: what was reported, how often and why, never
 * by whom. Dismiss, remove the post or comment, or delete the account.
 */
export default function ModerationScreen() {
  const { data, loading, error, refresh } = useFocusData(() => dataStore.getModerationQueue());
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);

  const act = async (action: ModerationAction) => {
    setBusy(true);
    setFailed(null);
    try {
      await dataStore.moderate(action);
    } catch (e) {
      // Someone else was quicker: the list below is up to date again.
      if (!(e instanceof DataStoreError && e.code === 'notFound')) setFailed(e);
    } finally {
      setPending(null);
      setBusy(false);
      await refresh();
    }
  };

  const items = data ?? [];
  const confirm = pending;

  return (
    <Screen scroll>
      <ScreenHeader back title={t.review.title} />
      <Text style={[type.caption, styles.hint]}>{t.review.hint}</Text>
      {failed || (error && !data) ? (
        <Text style={[type.caption, styles.error]}>{errorText(failed ?? error, t.review.failed)}</Text>
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title={t.review.emptyTitle} text={t.review.emptyText} />
      ) : (
        <View style={styles.list}>
          {items.map((item) => (
            <ModerationCard
              key={`${item.targetType}:${item.targetId}`}
              item={item}
              busy={busy}
              onDismiss={() => void act({ action: 'dismiss', targetType: item.targetType, targetId: item.targetId })}
              onRemove={() => setPending({ kind: 'remove', item })}
              onDeleteAccount={() => setPending({ kind: 'deleteAccount', item })}
            />
          ))}
        </View>
      )}

      <Sheet
        visible={confirm !== null}
        onClose={() => setPending(null)}
        title={
          confirm?.kind === 'deleteAccount'
            ? t.review.deleteTitle(confirm.item.author?.username ?? '')
            : confirm?.item.targetType === 'comment'
              ? t.review.removeTitle.comment
              : t.review.removeTitle.post
        }
        message={confirm?.kind === 'deleteAccount' ? t.review.deleteText : t.review.removeText}
      >
        <SheetAction
          icon={confirm?.kind === 'deleteAccount' ? 'person-remove-outline' : 'trash-outline'}
          label={confirm?.kind === 'deleteAccount' ? t.review.deleteConfirm : t.review.remove}
          destructive
          disabled={busy}
          onPress={() => {
            if (!confirm) return;
            const { item } = confirm;
            if (confirm.kind === 'deleteAccount' && item.author) {
              void act({ action: 'deleteAccount', userId: item.author.id });
            } else if (item.targetType === 'post' || item.targetType === 'comment') {
              void act({ action: 'remove', targetType: item.targetType, targetId: item.targetId });
            }
          }}
        />
        <SheetAction label={t.common.cancel} onPress={() => setPending(null)} />
      </Sheet>
    </Screen>
  );
}

function ModerationCard({
  item,
  busy,
  onDismiss,
  onRemove,
  onDeleteAccount,
}: {
  item: ModerationItem;
  busy: boolean;
  onDismiss: () => void;
  onRemove: () => void;
  onDeleteAccount: () => void;
}) {
  const gone = item.author === null || (!item.post && !item.comment && !item.profile);
  const removable = !gone && (item.targetType === 'post' || item.targetType === 'comment');

  return (
    <View style={styles.card} testID={`mod-item-${item.targetType}`}>
      <Text style={[type.bodyBold, styles.text]}>
        {t.review.types[item.targetType]} · {t.review.reports(item.reportCount)}
      </Text>
      <Text style={[type.caption, styles.muted]}>
        {[
          item.author ? t.review.by(item.author.username) : null,
          t.review.last(formatTimeAgo(item.lastReportedAt, new Date())),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>

      <View style={styles.reasons}>
        {item.reasons.map(({ reason, count }) => (
          <View key={reason} style={styles.reason}>
            <Text style={[type.caption, styles.text]}>
              {t.moderation.reasons[reason]}
              {count > 1 ? ` ×${count}` : ''}
            </Text>
          </View>
        ))}
      </View>

      {gone ? <Text style={[type.body, styles.muted]}>{t.review.gone}</Text> : <Content item={item} />}

      <View style={styles.actions}>
        {gone ? (
          <Action label={t.review.done} onPress={onDismiss} disabled={busy} testID="mod-dismiss" />
        ) : (
          <>
            <Action label={t.review.dismiss} onPress={onDismiss} disabled={busy} testID="mod-dismiss" />
            {removable ? (
              <Action label={t.review.remove} danger onPress={onRemove} disabled={busy} testID="mod-remove" />
            ) : (
              <Action
                label={t.review.deleteAccount}
                danger
                onPress={onDeleteAccount}
                disabled={busy}
                testID="mod-delete"
              />
            )}
          </>
        )}
      </View>
      {removable ? (
        <Pressable
          accessibilityRole="button"
          onPress={onDeleteAccount}
          disabled={busy}
          hitSlop={8}
          style={styles.link}
          testID="mod-delete"
        >
          <Text style={[type.caption, styles.linkText]}>{t.review.deleteAccount}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Smaller than Button, so two fit side by side without wrapping. */
function Action({
  label,
  onPress,
  danger = false,
  disabled,
  testID,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled: boolean;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      style={({ pressed }) => [
        styles.action,
        danger && styles.actionDanger,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Content({ item }: { item: ModerationItem }) {
  if (item.post) {
    const { post } = item;
    const stats = [
      post.distanceM ? `${formatKm(post.distanceM)} ${t.units.km}` : null,
      post.durationS ? formatDuration(post.durationS) : null,
    ].filter(Boolean);
    return (
      <View style={styles.post}>
        <View style={styles.photo}>
          <ProofPhoto back={post.photos.back} front={post.photos.front} thumb swappable />
        </View>
        <View style={styles.postInfo}>
          {post.sport ? (
            <View style={styles.sport}>
              <SportIcon sport={post.sport} size={18} />
              <Text style={[type.bodyBold, styles.text]}>{t.sports[post.sport]}</Text>
            </View>
          ) : null}
          {stats.length ? <Text style={[type.body, styles.text]}>{stats.join(' · ')}</Text> : null}
          <Text style={[type.caption, styles.muted]}>
            {formatTimeAgo(post.createdAt, new Date())} · {t.visibility.options[post.visibility]}
          </Text>
        </View>
      </View>
    );
  }
  if (item.comment) {
    return (
      <View style={styles.quote}>
        <Text style={[type.body, styles.text]}>{item.comment.text}</Text>
      </View>
    );
  }
  if (item.profile && item.author) {
    return (
      <View style={styles.profile}>
        <Avatar username={item.author.username} uri={item.profile.avatarUrl} size={48} />
        <Text style={[type.heading, styles.text]}>{item.author.username}</Text>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, marginTop: spacing.sm },
  error: { color: colors.danger, marginTop: spacing.sm },
  list: { gap: spacing.lg, marginTop: spacing.lg, paddingBottom: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  reason: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  post: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs },
  photo: { width: 120 },
  postInfo: { flex: 1, gap: spacing.xs, justifyContent: 'center' },
  sport: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  quote: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: {
    // Grows with the label: "Account löschen" needs more room than "Kein Verstoß".
    flexGrow: 1,
    flexBasis: 'auto',
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceAlt,
  },
  actionDanger: { backgroundColor: colors.danger },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  link: { alignSelf: 'center', paddingVertical: spacing.xs },
  linkText: { color: colors.danger },
});
