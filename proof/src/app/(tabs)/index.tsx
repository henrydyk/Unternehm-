import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { PostCard } from '@/components/PostCard';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

/** Feed: only me and confirmed friends. Interactions follow in step 3. */
export default function FeedScreen() {
  const { data, refreshing, refresh, loading } = useFocusData(() => dataStore.getFeed());
  const now = new Date();

  return (
    <Screen bottomInset={false} contentStyle={styles.noPad}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.post.id}
        renderItem={({ item }) => <PostCard item={item} now={now} />}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={<ScreenHeader title={t.feed.title} />}
        ListEmptyComponent={
          loading ? undefined : <EmptyState icon="people-outline" title={t.feed.emptyTitle} text={t.feed.emptyText} />
        }
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />
        }
      />
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  noPad: { paddingHorizontal: 0 },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: spacing.xxl },
});
