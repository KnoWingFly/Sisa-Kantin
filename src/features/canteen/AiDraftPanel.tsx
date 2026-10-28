import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { colors, radius, spacing, typography } from '@/theme';

import type { ListingDraft } from './aiDraft';

type AiDraftPanelProps = {
  /** Uploads the chosen photo (once) and returns its storage path. */
  ensureUploaded: () => Promise<string>;
  generate: (photoPath: string) => Promise<ListingDraft>;
  /** Receives the draft; the parent copies it into editable form fields. */
  onDraft: (draft: ListingDraft) => void;
  /** Lets the parent block Publish while a draft is being generated. */
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
};

/**
 * "Fill from photo": asks the AI for a draft of the title and description.
 * The result only fills editable fields; the canteen must still review and
 * press Publish. Any failure leaves the manual form fully usable.
 */
export function AiDraftPanel({
  ensureUploaded,
  generate,
  onDraft,
  onBusyChange,
  disabled = false,
}: AiDraftPanelProps) {
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);

  async function run() {
    if (state === 'loading') return;
    setState('loading');
    setError(null);
    onBusyChange?.(true);
    try {
      const path = await ensureUploaded();
      const draft = await generate(path);
      onDraft(draft);
      setCategory(draft.category || null);
      setState('ready');
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(
        message === 'photo.errors.upload' || message === 'photo.errors.tooLarge'
          ? t(message)
          : rpcErrorText(t, e),
      );
      setState('error');
    } finally {
      onBusyChange?.(false);
    }
  }

  return (
    <View style={styles.panel}>
      <Button
        label={state === 'loading' ? t('aiDraft.loading') : t('aiDraft.fill')}
        variant="secondary"
        onPress={() => void run()}
        loading={state === 'loading'}
        disabled={disabled}
        testID="ai-draft-fill"
      />
      <Text style={styles.note}>{t('aiDraft.note')}</Text>
      {state === 'ready' ? (
        <View testID="ai-draft-ready" style={styles.result}>
          <Text style={styles.success} role="status">
            {t('aiDraft.applied')}
          </Text>
          {category ? <Text style={styles.note}>{t('aiDraft.category', { category })}</Text> : null}
        </View>
      ) : null}
      {state === 'error' && error ? (
        <View testID="ai-draft-error" style={styles.result}>
          <Text style={styles.error} role="alert">
            {error}
          </Text>
          <Text style={styles.note}>{t('aiDraft.fallback')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  result: { gap: spacing.xs },
  note: { ...typography.caption, color: colors.textMuted },
  success: { ...typography.body, color: colors.success },
  error: { ...typography.body, color: colors.danger },
});
