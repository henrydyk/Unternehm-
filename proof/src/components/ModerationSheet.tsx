import { useState, type ComponentProps } from 'react';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import { REPORT_REASONS, type PublicProfile, type ReportReason, type ReportTargetType } from '@/data/types';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { colors, type } from '@/theme';

import { Sheet, SheetAction } from './Sheet';

/** What the ⋯ menu is about: a post, a comment or a profile, and whose it is. */
export interface ModerationTarget {
  type: ReportTargetType;
  id: string;
  user: Pick<PublicProfile, 'id' | 'username'>;
}

export interface ExtraAction {
  label: string;
  icon: ComponentProps<typeof SheetAction>['icon'];
  destructive?: boolean;
  /** Ask first (e.g. ending a friendship): the action runs after the confirm button. */
  confirm?: { title: string; message: string; label: string };
  onPress: () => Promise<void> | void;
}

interface ModerationSheetProps {
  /** null closes the sheet. Give the sheet a `key` per target so it starts at the menu. */
  target: ModerationTarget | null;
  onClose: () => void;
  /** After a block: the caller reloads or leaves the screen. */
  onBlocked: (userId: string) => void;
  /** Shown above Melden/Blockieren, e.g. deleting a comment. */
  extraActions?: ExtraAction[];
}

type Step = 'menu' | 'reasons' | 'reported' | 'confirmBlock' | 'confirmExtra';

/**
 * The ⋯ menu everywhere (feed, comments, profiles): report with a reason,
 * then optionally block; or block after a confirmation.
 */
export function ModerationSheet({ target, onClose, onBlocked, extraActions = [] }: ModerationSheetProps) {
  const { userId: me } = useSession();
  const [step, setStep] = useState<Step>('menu');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const [pending, setPending] = useState<ExtraAction | null>(null);

  if (!target) return null;
  const { username } = target.user;
  const isOwn = target.user.id === me;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailed(null);
    try {
      await action();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(false);
    }
  };

  const report = (reason: ReportReason) =>
    run(async () => {
      await dataStore.report({ targetType: target.type, targetId: target.id, reason });
      setStep('reported');
    });

  const block = () =>
    run(async () => {
      await dataStore.blockUser(target.user.id);
      onClose();
      onBlocked(target.user.id);
    });

  const error = failed ? <Text style={[type.caption, styles.error]}>{errorText(failed)}</Text> : null;

  const runExtra = (action: ExtraAction) =>
    run(async () => {
      await action.onPress();
      onClose();
    });

  if (step === 'confirmExtra' && pending?.confirm) {
    return (
      <Sheet visible onClose={onClose} title={pending.confirm.title} message={pending.confirm.message}>
        <SheetAction
          icon={pending.icon}
          label={pending.confirm.label}
          destructive={pending.destructive}
          onPress={() => runExtra(pending)}
          disabled={busy}
        />
        <SheetAction icon="close" label={t.common.cancel} onPress={onClose} />
        {error}
      </Sheet>
    );
  }

  if (step === 'reasons') {
    return (
      <Sheet visible onClose={onClose} title={t.moderation.reportTitle[target.type]} message={t.moderation.reportQuestion}>
        {REPORT_REASONS.map((reason) => (
          <SheetAction key={reason} label={t.moderation.reasons[reason]} onPress={() => report(reason)} disabled={busy} />
        ))}
        <SheetAction icon="close" label={t.common.cancel} onPress={onClose} />
        {error}
      </Sheet>
    );
  }

  if (step === 'reported') {
    return (
      <Sheet
        visible
        onClose={onClose}
        title={t.moderation.reportedTitle}
        message={
          dataStore.backend === 'local'
            ? `${t.moderation.reportedText(username)}\n\n${t.moderation.reportedPrototype}`
            : t.moderation.reportedText(username)
        }
      >
        <SheetAction
          icon="ban-outline"
          label={t.moderation.alsoBlock(username)}
          destructive
          onPress={() => setStep('confirmBlock')}
        />
        <SheetAction icon="checkmark" label={t.common.done} onPress={onClose} />
      </Sheet>
    );
  }

  if (step === 'confirmBlock') {
    return (
      <Sheet visible onClose={onClose} title={t.moderation.blockTitle(username)} message={t.moderation.blockText}>
        <SheetAction icon="ban-outline" label={t.moderation.blockConfirm} destructive onPress={block} disabled={busy} />
        <SheetAction icon="close" label={t.common.cancel} onPress={onClose} />
        {error}
      </Sheet>
    );
  }

  return (
    <Sheet visible onClose={onClose}>
      {extraActions.map((action) => (
        <SheetAction
          key={action.label}
          icon={action.icon}
          label={action.label}
          destructive={action.destructive}
          disabled={busy}
          onPress={() => {
            if (action.confirm) {
              setPending(action);
              setStep('confirmExtra');
            } else {
              void runExtra(action);
            }
          }}
        />
      ))}
      {isOwn ? null : (
        <>
          <SheetAction icon="flag-outline" label={t.moderation.report} onPress={() => setStep('reasons')} />
          <SheetAction
            icon="ban-outline"
            label={t.moderation.block(username)}
            destructive
            onPress={() => setStep('confirmBlock')}
          />
        </>
      )}
      <SheetAction icon="close" label={t.common.cancel} onPress={onClose} />
      {error}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, marginTop: 4 },
});
