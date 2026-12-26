import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Text } from '@/components/Text';
import { t } from '@/i18n';
import { REMINDER_HOURS, type ReminderSettings as Settings } from '@/lib/reminders';
import { getReminderSettings, REMINDERS_AVAILABLE, saveReminderSettings, syncReminders } from '@/services/reminders';
import { colors, radius, spacing, type } from '@/theme';

interface ReminderSettingsProps {
  /** The current streak, to plan tonight's text. */
  streak: { streakCurrent: number; lastProofDate: string | null };
}

/** On/off and the hour of the evening reminder. Stored on this phone only. */
export function ReminderSettings({ streak }: ReminderSettingsProps) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [notice, setNotice] = useState<'denied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getReminderSettings().then((s) => {
      if (!cancelled) setSettings(s);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const change = async (next: Settings) => {
    setBusy(true);
    setNotice(null);
    setSettings(next);
    try {
      const result = await saveReminderSettings(next);
      if (result === 'denied') {
        setSettings({ ...next, enabled: false });
        setNotice('denied');
      }
      await syncReminders(streak);
    } catch {
      setNotice('failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={[type.section, { color: colors.text }]}>{t.reminders.title}</Text>
      {!REMINDERS_AVAILABLE ? (
        <Text style={[type.caption, styles.dim]}>{t.reminders.phoneOnly}</Text>
      ) : settings ? (
        <>
          <View style={styles.card}>
            <View style={styles.toggle}>
              <Text style={[type.bodyBold, styles.text, styles.grow]}>{t.reminders.toggle}</Text>
              <Switch
                value={settings.enabled}
                onValueChange={(enabled) => void change({ ...settings, enabled })}
                disabled={busy}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor={settings.enabled ? colors.onPrimary : colors.text}
                accessibilityLabel={t.reminders.toggle}
                testID="reminder-toggle"
              />
            </View>
            {settings.enabled ? (
              <View style={styles.hours} accessibilityRole="radiogroup">
                {REMINDER_HOURS.map((hour) => {
                  const selected = hour === settings.hour;
                  return (
                    <Pressable
                      key={hour}
                      onPress={() => void change({ ...settings, hour })}
                      disabled={busy}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected, disabled: busy }}
                      style={({ pressed }) => [styles.hour, selected && styles.selected, pressed && styles.pressed]}
                    >
                      <Text style={[type.caption, { color: selected ? colors.onPrimary : colors.text }]}>
                        {t.reminders.hour(hour)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
          <Text style={[type.caption, notice ? styles.error : styles.dim]}>
            {notice === 'denied' ? t.reminders.denied : notice === 'failed' ? t.reminders.failed : t.reminders.hint}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm, marginBottom: spacing.xl },
  muted: { color: colors.textMuted },
  dim: { color: colors.textDim },
  error: { color: colors.danger },
  text: { color: colors.text },
  grow: { flex: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hours: { flexDirection: 'row', gap: spacing.xs },
  hour: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  selected: { backgroundColor: colors.primary },
  pressed: { opacity: 0.7 },
});
