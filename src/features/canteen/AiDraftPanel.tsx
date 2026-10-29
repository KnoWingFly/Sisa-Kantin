import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Icon } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import type { ListingDraft } from './aiDraft';

type AiDraftPanelProps = {
  /** Uploads the chosen photo (once) and returns its storage path. */
  ensureUploaded: () => Promise<string>;
  generate: (photoPath: string) => Promise<ListingDraft>;
  /** Receives the draft; the parent copies it into editable form fields. */
  onDraft: (draft: ListingDraft) => void;
  /** Lets the parent block Save while a draft is being generated. */
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
};

/**
 * "Isi dari foto": asks the AI for a draft of the menu name, category and description. The
 * result only fills editable fields; nothing is saved until the canteen presses Save. Any
 * failure leaves the manual form fully usable.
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
  // A ref, not state: two taps in the same frame must still send one request.
  const running = useRef(false);

  async function run() {
    if (running.current) return;
    running.current = true;
    setState('loading');
    setError(null);
    onBusyChange?.(true);
    try {
      const path = await ensureUploaded();
      const draft = await generate(path);
      onDraft(draft);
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
      running.current = false;
      onBusyChange?.(false);
    }
  }

  return (
    <View style={styles.panel}>
      <Button
        label={state === 'loading' ? t('aiDraft.loading') : t('aiDraft.fill')}
        icon="sparkles"
        variant="ghost"
        onPress={() => void run()}
        loading={state === 'loading'}
        disabled={disabled}
        block
        testID="ai-draft-fill"
      />
      <AppText variant="caption" color="textMuted">
        {t('aiDraft.note')}
      </AppText>
      {state === 'ready' ? (
        <View testID="ai-draft-ready" style={styles.result}>
          <Icon name="circle-check" color="success" size="lg" />
          <AppText color="success" role="status" style={styles.flex}>
            {t('aiDraft.applied')}
          </AppText>
        </View>
      ) : null}
      {state === 'error' && error ? (
        <View testID="ai-draft-error" style={styles.errorBox}>
          <AppText color="danger" role="alert">
            {error}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {t('aiDraft.fallback')}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  panel: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceAlt,
  },
  result: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  errorBox: { gap: t.spacing.xs },
}));
