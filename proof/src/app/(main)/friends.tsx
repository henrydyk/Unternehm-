import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { ModerationSheet, type ModerationTarget } from '@/components/ModerationSheet';
import { Pill } from '@/components/Pill';
import { QrCode } from '@/components/QrCode';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet } from '@/components/Sheet';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import type { FriendRelation, FriendRequest, PublicProfile, UserSearchResult } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { formatTimeAgo } from '@/lib/format';
import { inviteUrl } from '@/lib/inviteUrl';
import { normalizeUsername } from '@/lib/username';
import { colors, inputReset, radius, spacing, type } from '@/theme';
import { effectiveStreak, streakStatus } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

async function loadFriends() {
  const [me, friends, requests, instant] = await Promise.all([
    dataStore.getMyProfile(),
    dataStore.listFriends(),
    dataStore.listFriendRequests(),
    dataStore.getInstantFriends(),
  ]);
  return { me, friends, requests, instant };
}

type Search = { query: string; result: UserSearchResult | null } | null;

/** Own username to share, exact search, open requests and the friends list. */
export default function FriendsScreen() {
  const router = useRouter();
  const { data, refresh } = useFocusData(loadFriends);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<Search>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [menu, setMenu] = useState<ModerationTarget | null>(null);
  const [showCode, setShowCode] = useState(false);
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);

  const incoming = data?.requests.filter((r) => r.direction === 'incoming') ?? [];
  const outgoing = data?.requests.filter((r) => r.direction === 'outgoing') ?? [];

  /** Runs a friend action, then reloads lists and the search result. */
  const act = async (userId: string, action: () => Promise<unknown>) => {
    setBusy(userId);
    setFailed(null);
    try {
      await action();
      if (search)
        setSearch({
          query: search.query,
          result: await dataStore.findUserByUsername(search.query),
        });
      await refresh();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(null);
    }
  };

  const runSearch = async (typed: string = query) => {
    const name = normalizeUsername(typed);
    if (!name) return;
    setFailed(null);
    try {
      setSearch({
        query: name,
        result: await dataStore.findUserByUsername(name),
      });
    } catch (e) {
      setFailed(e);
    }
  };

  const share = async (username: string) => {
    try {
      await Share.share({
        message: t.friends.shareMessage(username, inviteUrl(username)),
      });
    } catch {
      // Sharing is not available everywhere (e.g. some browsers); the name is on screen anyway.
    }
  };

  const openProfile = (userId: string) => router.push({ pathname: '/user/[id]', params: { id: userId } });

  return (
    <Screen scroll>
      <ScreenHeader title={t.friends.title} />

      {data?.me ? (
        <View style={styles.card}>
          <View style={styles.grow}>
            <Text style={[type.label, styles.muted]}>{t.friends.myName}</Text>
            <Text style={[type.heading, styles.text]} selectable>
              {data.me.username}
            </Text>
          </View>
          <View style={styles.cardActions}>
            <Pill label={t.friends.myCode} icon="qr-code-outline" onPress={() => setShowCode(true)} testID="my-code" />
            <Pill label={t.friends.share} icon="share-outline" onPress={() => share(data.me!.username)} />
          </View>
        </View>
      ) : null}

      <Section title={t.friends.addTitle}>
        <View style={styles.searchRow}>
          <TextInput
            maxFontSizeMultiplier={FONT_SCALE.tight}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => runSearch()}
            placeholder={t.friends.searchPlaceholder}
            placeholderTextColor={colors.textDim}
            style={[type.body, styles.input, inputReset]}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="search"
            keyboardAppearance="dark"
            selectionColor={colors.primary}
            cursorColor={colors.primary}
            accessibilityLabel={t.friends.searchPlaceholder}
            testID="friend-search"
          />
          <Pressable
            onPress={() => runSearch()}
            accessibilityRole="button"
            accessibilityLabel={t.friends.search}
            style={styles.searchButton}
            testID="friend-search-go"
          >
            <Ionicons name="search" size={22} color={colors.onPrimary} />
          </Pressable>
        </View>
        <View style={styles.scanRow}>
          <Pill label={t.friends.scan} icon="scan-outline" onPress={() => router.push('/scan')} testID="scan-code" />
        </View>
        {data && data.instant.length > 0 ? (
          <View style={styles.instant}>
            <Text style={[type.caption, styles.muted]}>{t.friends.instantHint}</Text>
            <View style={styles.instantNames}>
              {data.instant.map((name) => (
                <Pill
                  key={name}
                  label={name}
                  onPress={() => {
                    setQuery(name);
                    void runSearch(name);
                  }}
                  testID={`instant-${name}`}
                />
              ))}
            </View>
          </View>
        ) : null}
        {search === null ? (
          <Text style={[type.caption, styles.muted]}>{t.friends.searchHint}</Text>
        ) : search.result ? (
          <SearchResult
            result={search.result}
            busy={busy === search.result.id}
            onAdd={(id) => act(id, () => dataStore.sendFriendRequest(id))}
            onAccept={(id) => act(id, () => dataStore.acceptFriendRequest(id))}
            onWithdraw={(id) => act(id, () => dataStore.removeFriendship(id))}
            onOpen={openProfile}
          />
        ) : (
          <Text style={[type.body, styles.muted]}>{t.friends.notFound(search.query)}</Text>
        )}
      </Section>

      {incoming.length > 0 ? (
        <Section title={t.friends.incomingTitle}>
          {incoming.map((r) => (
            <RequestRow
              key={r.userId}
              request={r}
              now={now}
              below={
                <>
                  <Pill
                    label={t.friends.accept}
                    primary
                    disabled={busy === r.userId}
                    onPress={() => act(r.userId, () => dataStore.acceptFriendRequest(r.userId))}
                    testID={`accept-${r.username}`}
                  />
                  <Pill
                    label={t.friends.decline}
                    disabled={busy === r.userId}
                    onPress={() => act(r.userId, () => dataStore.removeFriendship(r.userId))}
                  />
                </>
              }
            >
              <Pressable
                onPress={() =>
                  setMenu({
                    type: 'profile',
                    id: r.userId,
                    user: { id: r.userId, username: r.username },
                  })
                }
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t.feed.more}
              >
                <Ionicons name="ellipsis-horizontal" size={22} color={colors.textMuted} />
              </Pressable>
            </RequestRow>
          ))}
        </Section>
      ) : null}

      {outgoing.length > 0 ? (
        <Section title={t.friends.outgoingTitle}>
          {outgoing.map((r) => (
            <RequestRow key={r.userId} request={r} now={now}>
              <Pill
                label={t.friends.withdraw}
                disabled={busy === r.userId}
                onPress={() => act(r.userId, () => dataStore.removeFriendship(r.userId))}
              />
            </RequestRow>
          ))}
        </Section>
      ) : null}

      <Section title={t.friends.listTitle(data?.friends.length ?? 0)}>
        {data && data.friends.length === 0 ? (
          <Text style={[type.body, styles.muted]}>{t.friends.empty}</Text>
        ) : (
          data?.friends.map((friend) => (
            <FriendRow key={friend.id} friend={friend} now={now} onPress={() => openProfile(friend.id)} />
          ))
        )}
      </Section>

      {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.common.error)}</Text> : null}

      <ModerationSheet
        key={menu?.id ?? 'closed'}
        target={menu}
        onClose={() => setMenu(null)}
        onBlocked={() => void refresh()}
      />
      {data?.me ? (
        <Sheet visible={showCode} onClose={() => setShowCode(false)} title={t.friends.myCodeTitle}>
          <View style={styles.code}>
            <QrCode value={inviteUrl(data.me.username)} size={240} />
            <Text style={[type.heading, styles.text]}>{data.me.username}</Text>
            <Text style={[type.caption, styles.muted, styles.center]}>{t.friends.myCodeText}</Text>
            <Pill label={t.friends.shareLink} icon="share-outline" onPress={() => share(data.me!.username)} />
          </View>
        </Sheet>
      ) : null}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[type.section, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

interface RequestRowProps {
  request: FriendRequest;
  now: Date;
  /** Buttons on the right of the name. */
  children: ReactNode;
  /** Buttons under the name (incoming requests: accept / decline). */
  below?: ReactNode;
}

function RequestRow({ request, now, children, below }: RequestRowProps) {
  return (
    <View style={styles.row}>
      <Avatar username={request.username} size={40} />
      <View style={[styles.grow, styles.requestBody]}>
        <View>
          <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
            {request.username}
          </Text>
          <Text style={[type.caption, styles.muted]}>{formatTimeAgo(request.createdAt, now)}</Text>
        </View>
        {below ? <View style={styles.below}>{below}</View> : null}
      </View>
      {children}
    </View>
  );
}

function FriendRow({ friend, now, onPress }: { friend: PublicProfile; now: Date; onPress: () => void }) {
  const today = berlinDate(now);
  const streak = effectiveStreak(friend.streakCurrent, friend.lastProofDate, today);
  const atRisk = streakStatus(friend.streakCurrent, friend.lastProofDate, today) === 'atRisk';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${friend.username}, ${t.friends.streakA11y(streak)}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Avatar username={friend.username} uri={friend.avatarUrl} size={40} />
      <Text style={[type.bodyBold, styles.text, styles.grow]} numberOfLines={1}>
        {friend.username}
      </Text>
      <View style={styles.streak}>
        <Ionicons name="flame" size={18} color={streak > 0 ? colors.accent : colors.textDim} />
        <Text style={[type.numberSm, { color: streak > 0 ? colors.text : colors.textDim }]}>{streak}</Text>
        {atRisk ? <Ionicons name="hourglass-outline" size={16} color={colors.warning} /> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textDim} />
    </Pressable>
  );
}

interface SearchResultProps {
  result: UserSearchResult;
  busy: boolean;
  onAdd: (id: string) => void;
  onAccept: (id: string) => void;
  onWithdraw: (id: string) => void;
  onOpen: (id: string) => void;
}

function SearchResult({ result, busy, onAdd, onAccept, onWithdraw, onOpen }: SearchResultProps) {
  const actions: Record<FriendRelation, ReactNode> = {
    none: <Pill label={t.friends.add} primary disabled={busy} onPress={() => onAdd(result.id)} testID="friend-add" />,
    incoming: <Pill label={t.friends.accept} primary disabled={busy} onPress={() => onAccept(result.id)} />,
    outgoing: <Pill label={t.friends.withdraw} disabled={busy} onPress={() => onWithdraw(result.id)} />,
    friends: <Pill label={t.friends.isFriend} icon="checkmark" onPress={() => onOpen(result.id)} />,
  };
  return (
    <View style={styles.row} testID="friend-result">
      {/* Opens the profile: strangers show their public proofs there. */}
      <Pressable
        style={styles.resultUser}
        onPress={() => onOpen(result.id)}
        accessibilityRole="button"
        accessibilityLabel={t.feed.openProfile(result.username)}
        testID="friend-result-open"
      >
        <Avatar username={result.username} size={40} />
        <View style={styles.grow}>
          <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
            {result.username}
          </Text>
          {result.relation === 'outgoing' ? (
            <Text style={[type.caption, styles.muted]}>{t.friends.requested}</Text>
          ) : null}
        </View>
      </Pressable>
      {actions[result.relation]}
    </View>
  );
}

const styles = StyleSheet.create({
  instant: { gap: spacing.sm, marginBottom: spacing.sm },
  instantNames: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: {
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginTop: spacing.sm,
  },
  cardActions: { flexDirection: 'row', gap: spacing.sm },
  scanRow: { flexDirection: 'row' },
  code: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  center: { textAlign: 'center' },
  resultUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  section: { marginTop: spacing.xl, gap: spacing.md },
  searchRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    height: 48,
  },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
  },
  grow: { flex: 1 },
  requestBody: { gap: spacing.sm },
  below: { flexDirection: 'row', gap: spacing.sm },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger, marginTop: spacing.lg },
  pressed: { opacity: 0.7 },
});
