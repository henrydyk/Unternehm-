import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { OnboardingStep } from '@/components/OnboardingStep';
import { SportTile, TileSpacer } from '@/components/SportTile';
import { Text } from '@/components/Text';
import { dataStore, DataStoreError } from '@/data';
import { SPORTS, type Sport } from '@/data/types';
import { useOnboardingDraft } from '@/hooks/onboardingDraft';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { blockAgeGate } from '@/services/ageGate';
import { colors, spacing, type } from '@/theme';

export default function SportsScreen() {
  const router = useRouter();
  const { draft, update } = useOnboardingDraft();
  const [selected, setSelected] = useState<Sport[]>(draft.favoriteSports);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(sport: Sport) {
    setSelected((s) => (s.includes(sport) ? s.filter((x) => x !== sport) : [...s, sport]));
  }

  async function finish() {
    if (!draft.birthdate || !draft.username) {
      router.replace('/onboarding');
      return;
    }
    update({ favoriteSports: selected });
    setSaving(true);
    setError(null);
    try {
      // On success the session changes and the root guard shows the tabs.
      await dataStore.createProfile({
        username: draft.username,
        birthdate: draft.birthdate,
        favoriteSports: selected,
      });
    } catch (e) {
      setSaving(false);
      if (e instanceof DataStoreError && e.code === 'tooYoung') {
        await blockAgeGate();
        router.replace('/onboarding/blocked');
      } else if (e instanceof DataStoreError && e.code === 'usernameTaken') {
        setError(t.onboarding.usernameErrors.taken);
      } else {
        setError(errorText(e));
      }
    }
  }

  return (
    <OnboardingStep
      step={3}
      title={t.onboarding.sportsTitle}
      hint={t.onboarding.sportsHint}
      footer={
        <>
          {error ? <Text style={[type.bodyBold, styles.error]}>{error}</Text> : null}
          <Button label={t.onboarding.finish} onPress={finish} loading={saving} disabled={selected.length === 0} />
        </>
      }
    >
      <View style={styles.grid}>
        {SPORTS.map((sport) => (
          <SportTile
            key={sport}
            sport={sport}
            compact
            selected={selected.includes(sport)}
            onPress={() => toggle(sport)}
          />
        ))}
        <TileSpacer count={SPORTS.length} />
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  error: { color: colors.danger, textAlign: 'center' },
});
