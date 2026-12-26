import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RelationAction } from '@/components/RelationAction';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { normalizeUsername } from '@/lib/username';
import { colors, spacing, type } from '@/theme';

async function loadInvite(username: string) {
  const [me, user] = await Promise.all([dataStore.getMyProfile(), dataStore.findUserByUsername(username)]);
  return { isMe: me?.username === username, user };
}

/**
 * Opened by an invite link or a scanned QR code (proof://add/<username>).
 * Shows the name only, like the search, and the friend request button.
 */
export default function AddFriendScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ username: string }>();
  const username = normalizeUsername(String(params.username ?? ''));
  const { data, loading, refresh } = useFocusData(() => loadInvite(username));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const done = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(null);
    try {
      await action();
      await refresh();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) return <Screen>{null}</Screen>;
  const { user, isMe } = data;

  return (
    <Screen>
      <ScreenHeader back title={t.invite.title} />
      {isMe ? (
        <EmptyState icon="qr-code-outline" title={t.invite.self} text={t.invite.selfText} />
      ) : !user ? (
        <EmptyState icon="person-outline" title={t.invite.notFound(username)} text={t.invite.notFoundText} />
      ) : (
        <View style={styles.hero}>
          <Avatar username={user.username} size={88} />
          <Text style={[type.title, styles.text]}>{user.username}</Text>
          {user.relation === 'friends' ? (
            <Text style={[type.body, styles.muted]}>{t.invite.isFriend}</Text>
          ) : user.relation === 'outgoing' ? (
            <Text style={[type.body, styles.muted, styles.center]}>{t.invite.sent}</Text>
          ) : null}
          <RelationAction
            relation={user.relation}
            busy={busy}
            onAdd={() => act(() => dataStore.sendFriendRequest(user.id))}
            onAccept={() => act(() => dataStore.acceptFriendRequest(user.id))}
            onWithdraw={() => act(() => dataStore.removeFriendship(user.id))}
          />
          {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.user.actionFailed)}</Text> : null}
          <View style={styles.links}>
            <Button
              label={t.invite.openProfile}
              variant="secondary"
              onPress={() =>
                router.replace({
                  pathname: '/user/[id]',
                  params: { id: user.id },
                })
              }
            />
            <Button label={t.invite.done} variant="ghost" onPress={done} />
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  center: { textAlign: 'center' },
  error: { color: colors.danger },
  links: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.xl },
});
