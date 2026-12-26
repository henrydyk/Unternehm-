import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { FriendRelation } from '@/data/types';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

import { Pill } from './Pill';

interface RelationActionProps {
  relation: FriendRelation;
  busy: boolean;
  onAdd: () => void;
  onAccept: () => void;
  onWithdraw: () => void;
}

/** Anfrage senden / Annehmen / Angefragt + Zurückziehen. Nothing for friends. */
export function RelationAction({ relation, busy, onAdd, onAccept, onWithdraw }: RelationActionProps) {
  const actions: Record<FriendRelation, ReactNode> = {
    none: (
      <Pill label={t.friends.add} icon="person-add-outline" primary disabled={busy} onPress={onAdd} testID="user-add" />
    ),
    incoming: (
      <Pill label={t.friends.accept} icon="checkmark" primary disabled={busy} onPress={onAccept} testID="user-accept" />
    ),
    outgoing: (
      <View style={styles.requested}>
        <Text style={[type.caption, styles.muted]}>{t.friends.requested}</Text>
        <Pill label={t.friends.withdraw} disabled={busy} onPress={onWithdraw} />
      </View>
    ),
    friends: null,
  };
  return actions[relation];
}

const styles = StyleSheet.create({
  muted: { color: colors.textMuted },
  requested: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
