import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SportTile } from '@/components/SportTile';
import { SPORTS, type Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

/** Pick a sport. Tracking + verification follow in step 1. */
export default function StartScreen() {
  const [picked, setPicked] = useState<Sport | null>(null);

  return (
    <Screen scroll bottomInset={false}>
      <ScreenHeader title={t.start.title} />
      <Text style={[type.body, styles.hint]}>{t.start.hint}</Text>
      <View style={styles.grid}>
        {SPORTS.map((sport) => (
          <SportTile
            key={sport}
            sport={sport}
            selected={picked === sport}
            onPress={() => setPicked(sport)}
            note={picked === sport ? t.common.comingInStep(1) : undefined}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
});
