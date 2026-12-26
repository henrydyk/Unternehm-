import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { METRIC_ICONS } from '@/components/ChallengeParts';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { CHALLENGE_METRICS, CHALLENGE_NAME_MAX, type ChallengeMetric } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { formatWeekRange } from '@/lib/format';
import { colors, inputReset, radius, spacing, type } from '@/theme';
import { addDays, berlinDate, weekStartOf } from '@/verification/time';

/** Name, what counts, this or next week, and which friends to invite. */
export default function NewChallengeScreen() {
  const router = useRouter();
  const { data: friends } = useFocusData(() => dataStore.listFriends());
  const [name, setName] = useState('');
  const [metric, setMetric] = useState<ChallengeMetric>('proofs');
  const [thisWeek] = useState(() => weekStartOf(berlinDate(new Date())));
  const [weekStart, setWeekStart] = useState(thisWeek);
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);

  const nameLength = [...name.trim()].length;
  const valid = nameLength >= 1 && nameLength <= CHALLENGE_NAME_MAX && invited.size > 0;
  const weeks = [
    { start: thisWeek, label: t.challenges.thisWeek },
    { start: addDays(thisWeek, 7), label: t.challenges.nextWeek },
  ];

  const toggle = (id: string) =>
    setInvited((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const create = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const view = await dataStore.createChallenge({ name, metric, weekStart, inviteIds: [...invited] });
      router.replace({ pathname: '/challenge/[id]', params: { id: view.challenge.id } });
    } catch (e) {
      setFailed(e);
      setBusy(false);
    }
  };

  return (
    <Screen
      scroll
      footer={
        <>
          {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.common.error)}</Text> : null}
          {!valid && nameLength > 0 && invited.size === 0 ? (
            <Text style={[type.caption, styles.muted]}>{t.challenges.createHint}</Text>
          ) : null}
          <Button
            label={t.challenges.create}
            onPress={create}
            disabled={!valid}
            loading={busy}
            testID="create-challenge"
          />
        </>
      }
    >
      <ScreenHeader back title={t.challenges.new} />

      <Label>{t.challenges.nameLabel}</Label>
      <TextInput
        maxFontSizeMultiplier={FONT_SCALE.tight}
        value={name}
        onChangeText={setName}
        placeholder={t.challenges.namePlaceholder}
        placeholderTextColor={colors.textDim}
        style={[type.body, styles.input, inputReset]}
        maxLength={CHALLENGE_NAME_MAX * 2}
        returnKeyType="done"
        keyboardAppearance="dark"
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        accessibilityLabel={t.challenges.nameLabel}
        testID="challenge-name"
      />
      <Text style={[type.caption, nameLength > CHALLENGE_NAME_MAX ? styles.error : styles.muted, styles.counter]}>
        {nameLength}/{CHALLENGE_NAME_MAX}
      </Text>

      <Label>{t.challenges.metricLabel}</Label>
      <View style={styles.tiles}>
        {CHALLENGE_METRICS.map((m) => {
          const selected = m === metric;
          return (
            <Pressable
              key={m}
              onPress={() => setMetric(m)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}
              testID={`metric-${m}`}
            >
              <Ionicons name={METRIC_ICONS[m]} size={26} color={selected ? colors.text : colors.textMuted} />
              <Text style={[type.caption, selected ? styles.text : styles.muted]}>{t.challenges.metric[m]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={[type.caption, styles.muted, styles.below]}>{t.challenges.metricHint[metric]}</Text>

      <Label>{t.challenges.weekLabel}</Label>
      <View style={styles.tiles}>
        {weeks.map((w) => {
          const selected = w.start === weekStart;
          return (
            <Pressable
              key={w.start}
              onPress={() => setWeekStart(w.start)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}
              testID={w.start === thisWeek ? 'week-this' : 'week-next'}
            >
              <Text style={[type.bodyBold, selected ? styles.text : styles.muted]}>{w.label}</Text>
              <Text style={[type.caption, styles.muted]}>{formatWeekRange(w.start, addDays(w.start, 6))}</Text>
            </Pressable>
          );
        })}
      </View>

      <Label>{t.challenges.inviteLabel(invited.size)}</Label>
      {friends && friends.length === 0 ? (
        <View style={styles.noFriends}>
          <Text style={[type.body, styles.muted]}>{t.challenges.noFriends}</Text>
          <Button label={t.challenges.findFriends} variant="secondary" onPress={() => router.push('/friends')} />
        </View>
      ) : (
        friends?.map((friend) => {
          const selected = invited.has(friend.id);
          return (
            <Pressable
              key={friend.id}
              onPress={() => toggle(friend.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={friend.username}
              style={({ pressed }) => [styles.friend, pressed && styles.pressed]}
              testID={`invite-${friend.username}`}
            >
              <Avatar username={friend.username} uri={friend.avatarUrl} size={36} />
              <Text style={[type.bodyBold, styles.text, styles.grow]} numberOfLines={1}>
                {friend.username}
              </Text>
              <Ionicons
                name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                size={26}
                color={selected ? colors.text : colors.textDim}
              />
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

function Label({ children }: { children: string }) {
  return <Text style={[type.section, styles.label, { color: colors.text }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  label: { marginTop: spacing.xl, marginBottom: spacing.sm },
  input: {
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    height: 52,
  },
  counter: { alignSelf: 'flex-end', marginTop: spacing.xs },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  selected: { borderColor: colors.primary },
  below: { marginTop: spacing.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  noFriends: { gap: spacing.md },
  grow: { flex: 1 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  pressed: { opacity: 0.7 },
});
