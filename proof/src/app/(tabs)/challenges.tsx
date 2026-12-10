import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { t } from '@/i18n';

/** Weekly challenges with leaderboard follow in step 4. */
export default function ChallengesScreen() {
  return (
    <Screen bottomInset={false}>
      <ScreenHeader title={t.challenges.title} />
      <EmptyState icon="trophy-outline" title={t.common.comingInStep(4)} />
    </Screen>
  );
}
