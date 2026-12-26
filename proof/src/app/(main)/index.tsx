import { useRouter } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { InboxBell } from '@/components/InboxBell';
import { type ListData, PostList } from '@/components/PostList';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SponsoredHighlight } from '@/components/SponsoredParts';
import { StreakChip } from '@/components/StreakChip';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { pickSponsoredHighlight } from '@/lib/sponsored';
import { berlinDate } from '@/verification/time';
import { colors, spacing } from '@/theme';

type Mode = 'friends' | 'discover';

/**
 * Home. Feed: me and confirmed friends. Discover: everyone's public proofs.
 * Newest first. The bar at the bottom leads everywhere else.
 */
export default function FeedScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('friends');
  const { data: me } = useFocusData(() => dataStore.getMyProfile());
  const { data: sponsored } = useFocusData(() => dataStore.listSponsoredChallenges());
  const today = berlinDate(new Date());
  const highlight = pickSponsoredHighlight(sponsored ?? [], today);
  const header = (
    <>
      <ScreenHeader
        center={
          <Text style={styles.wordmark} accessibilityRole="header">
            {t.app.name}
          </Text>
        }
        left={me ? <InboxBell /> : null}
        right={me ? <StreakChip profile={me} /> : null}
      />
      <ModeSwitch mode={mode} onChange={setMode} />
      {mode === 'friends' && highlight ? (
        <View style={styles.highlight}>
          <SponsoredHighlight
            view={highlight}
            today={today}
            onPress={() => router.push({ pathname: '/sponsored/[id]', params: { id: highlight.challenge.id } })}
          />
        </View>
      ) : null}
    </>
  );
  // A separate list per mode, so each keeps its own data and scroll position logic simple.
  return <ModeList key={mode} mode={mode} header={header} />;
}

async function loadList(mode: Mode): Promise<ListData> {
  if (mode === 'friends') return { items: await dataStore.getFeed(), requests: [] };
  const [items, requests] = await Promise.all([dataStore.getDiscover(), dataStore.listFriendRequests()]);
  return { items, requests };
}

function ModeList({ mode, header }: { mode: Mode; header: ReactElement }) {
  const router = useRouter();
  return mode === 'friends' ? (
    <PostList
      load={() => loadList('friends')}
      header={header}
      realtime
      empty={
        <EmptyState
          icon="people-outline"
          title={t.feed.emptyTitle}
          text={t.feed.emptyText}
          action={{ label: t.feed.findFriends, onPress: () => router.navigate('/friends') }}
        />
      }
    />
  ) : (
    <PostList
      load={() => loadList('discover')}
      header={header}
      hint={t.discover.hint}
      empty={<EmptyState icon="compass-outline" title={t.discover.emptyTitle} text={t.discover.emptyText} />}
    />
  );
}

const MODES: Mode[] = ['friends', 'discover'];

/** Two words under the wordmark: the selected one white, the other grey. */
function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {MODES.map((m) => {
        const selected = m === mode;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            hitSlop={8}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            testID={`feed-mode-${m}`}
            style={({ pressed }) => pressed && !selected && styles.pressed}
          >
            <Text style={[styles.mode, selected && styles.modeSelected]}>{t.feed.modes[m]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: { color: colors.text, fontSize: 26, lineHeight: 30, fontWeight: '900', letterSpacing: -1 },
  switch: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.xs,
  },
  mode: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.textDim },
  modeSelected: { color: colors.text },
  pressed: { opacity: 0.6 },
  highlight: { marginTop: spacing.sm },
});
