import { useLocalSearchParams } from 'expo-router';

import { EmptyState } from '@/components/EmptyState';
import { type ListData, PostList } from '@/components/PostList';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import { formatLongDate } from '@/lib/format';
import { t } from '@/i18n';
import { postsByDay } from '@/lib/calendar';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

async function loadDay(userId: string, date: string): Promise<ListData> {
  if (!ISO_DATE.test(date)) return { items: [], requests: [] };
  const items = postsByDay(await dataStore.getPostsOfUser(userId)).get(date) ?? [];
  return { items, requests: [] };
}

/** The proofs of one person on one calendar day, as full post cards. Opened from the profile calendar. */
export default function DayScreen() {
  const { userId, date } = useLocalSearchParams<{ userId: string; date: string }>();
  const title = ISO_DATE.test(date) ? formatLongDate(date, true) : '';
  return (
    <PostList
      load={() => loadDay(userId, date)}
      header={<ScreenHeader back title={title} />}
      empty={<EmptyState icon="calendar-outline" title={t.calendar.dayEmpty} />}
    />
  );
}
