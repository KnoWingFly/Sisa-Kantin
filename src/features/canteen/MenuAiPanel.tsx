import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Dialog, Icon } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { generateMenuDraft, type MenuDraft } from './aiDraft';

type MenuAiPanelProps = {
  /** False while the form has no photo to read (saved or newly chosen). */
  hasPhoto: boolean;
  /** Uploads the chosen photo once (if it is not stored yet) and returns its path. */
  ensureUploaded: () => Promise<string>;
  /** Receives the draft; the form copies it into editable fields. Returns false when the
   * draft's category matched none of the canteen's categories. */
  onDraft: (draft: MenuDraft) => boolean;
  /** True when the form already has text the draft would replace. */
  needsConfirm: boolean;
  /** Lets the form block Save while a draft is being generated. */
  onBusyChange?: (busy: boolean) => void;
  /** A save is running, or the form is read-only. */
  disabled?: boolean;
  /** Test hook: replaces the Edge Function call. */
  generate?: (photoPath: string) => Promise<MenuDraft>;
};

/**
 * "Isi dari foto": asks the AI for a DRAFT of the menu name, description and category.
 * The result only fills editable fields; nothing is saved until the canteen presses Save.
 * Any failure leaves the manual form fully usable.
 */
export function MenuAiPanel({
  hasPhoto,
  ensureUploaded,
  onDraft,
  needsConfirm,
  onBusyChange,
  disabled = false,
  generate = generateMenuDraft,
}: MenuAiPanelProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [categoryMatched, setCategoryMatched] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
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
      setCategoryMatched(onDraft(draft));
      setState('ready');
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(
        message === 'photo.errors.upload' ||
          message === 'photo.errors.tooLarge' ||
          message === 'photo.errors.processing'
          ? t(message)
          : rpcErrorText(t, e),
      );
      setState('error');
    } finally {
      running.current = false;
      onBusyChange?.(false);
    }
  }

  function press() {
    if (needsConfirm) setConfirmOpen(true);
    else void run();
  }

  const loading = state === 'loading';

  return (
    <View style={styles.panel}>
      <Button
        label={loading ? t('aiDraft.loading') : t('aiDraft.fill')}
        icon="sparkles"
        variant="secondary"
        onPress={press}
        loading={loading}
        disabled={disabled || !hasPhoto}
        block
        testID="ai-draft-fill"
      />
      <AppText variant="labelSm" color="textMuted" align="center">
        {hasPhoto ? t('aiDraft.caption') : t('aiDraft.needPhoto')}
      </AppText>
      {state === 'ready' ? (
        <View testID="ai-draft-ready" style={styles.result}>
          <Icon name="circle-check" color="success" size="lg" />
          <View style={styles.flex}>
            <AppText variant="labelMd" color="success" role="status">
              {t('aiDraft.applied')}
            </AppText>
            {categoryMatched ? null : (
              <AppText variant="labelSm" color="textMuted">
                {t('aiDraft.categoryHint')}
              </AppText>
            )}
          </View>
        </View>
      ) : null}
      {state === 'error' && error ? (
        <View testID="ai-draft-error" style={styles.errorBox}>
          <AppText variant="labelMd" color="danger" role="alert">
            {error}
          </AppText>
          <AppText variant="labelSm" color="textMuted">
            {t('aiDraft.fallback')}
          </AppText>
        </View>
      ) : null}

      <Dialog
        visible={confirmOpen}
        title={t('aiDraft.overwriteTitle')}
        icon="circle-alert"
        onClose={() => setConfirmOpen(false)}
        dismissable={!disabled}
        footer={
          <>
            <Button
              label={t('aiDraft.overwriteCancel')}
              variant="secondary"
              onPress={() => setConfirmOpen(false)}
              block
            />
            <Button
              label={t('aiDraft.overwriteConfirm')}
              variant="primary"
              onPress={() => {
                setConfirmOpen(false);
                void run();
              }}
              block
              testID="ai-draft-overwrite-confirm"
            />
          </>
        }
      >
        <AppText>{t('aiDraft.overwriteMessage')}</AppText>
      </Dialog>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  panel: { gap: t.spacing.sm },
  result: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  errorBox: { gap: t.spacing.xs },
}));
