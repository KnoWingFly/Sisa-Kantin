import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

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
  const styles = useStyles();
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

const useStyles = makeStyles((t) => ({
  panel: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surfaceAlt,
  },
  result: { gap: t.spacing.xs },
  note: { ...t.type.caption, color: t.colors.textMuted },
  success: { ...t.type.body, color: t.colors.success },
  error: { ...t.type.body, color: t.colors.danger },
}));
