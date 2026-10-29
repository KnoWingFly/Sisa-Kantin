import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText, Button, Card, Icon, TextField, useMotionEnabled } from '@/components';
import { formatPickupCode, formatRupiah } from '@/lib/format';
import { rpcErrorCode, rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import type { PickupResult } from './api';
import { isValidPickupCode, normalizePickupCode } from './pickupCode';

type ConfirmPickupFormProps = { confirm: (code: string) => Promise<PickupResult> };

/** One field: the canteen types the student's code. Spaces, dashes and case don't matter. */
export function ConfirmPickupForm({ confirm }: ConfirmPickupFormProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const motionEnabled = useMotionEnabled();
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PickupResult | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  const code = normalizePickupCode(input);

  // A ref, not state: two taps (or Enter + tap) in one frame must send one request.
  const inFlight = useRef(false);

  async function submit() {
    if (submitting || inFlight.current) return;
    setError(null);
    if (!isValidPickupCode(code)) {
      setError(t('confirm.errors.format'));
      return;
    }
    setSubmitting(true);
    inFlight.current = true;
    try {
      setResult(await confirm(code));
      setInput('');
    } catch (e) {
      // At the cashier, these two mean "do not hand the food over".
      const code = rpcErrorCode(e);
      setError(
        code === 'DEADLINE_PASSED' || code === 'INVALID_STATUS'
          ? t(`confirm.errors.${code}`)
          : rpcErrorText(t, e),
      );
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  function next() {
    setResult(null);
    setError(null);
    setInput('');
    inputRef.current?.focus();
  }

  if (result) {
    return (
      <Card style={styles.result} testID="confirm-success">
        <Animated.View entering={motionEnabled ? ZoomIn : undefined} style={styles.check}>
          <Icon name="check" color="onPrimary" size="xl" />
        </Animated.View>
        <AppText variant="title2" color="success" align="center" role="alert">
          {t('confirm.success')}
        </AppText>
        <AppText align="center">
          {t('confirm.summary', { title: result.listing_title, count: result.quantity })}
        </AppText>
        <View style={styles.dueBox}>
          <AppText variant="display" align="center" testID="confirm-due">
            {t('confirm.amountDue', { total: formatRupiah(result.total_due) })}
          </AppText>
        </View>
        <Button label={t('confirm.next')} icon="hash" onPress={next} block testID="confirm-next" />
      </Card>
    );
  }

  return (
    <Card style={styles.form}>
      <TextField
        ref={inputRef}
        label={t('confirm.codeLabel')}
        size="large"
        value={input}
        onChangeText={(text) => {
          setInput(text.slice(0, 16));
          setError(null);
        }}
        onSubmitEditing={() => void submit()}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        returnKeyType="done"
        maxLength={16}
        placeholder={t('confirm.codePlaceholder')}
        aria-invalid={error ? true : undefined}
        testID="confirm-input"
        autoFocus
      />
      {code.length > 0 ? (
        <AppText variant="title3" color="textMuted" align="center" testID="confirm-preview">
          {formatPickupCode(code)}
        </AppText>
      ) : null}
      {error ? (
        <View style={styles.errorBox}>
          <Icon name="triangle-alert" color="danger" />
          <AppText color="danger" role="alert" style={styles.flex} testID="confirm-error">
            {error}
          </AppText>
        </View>
      ) : null}
      <Button
        label={t('confirm.submit')}
        icon="check"
        onPress={() => void submit()}
        loading={submitting}
        disabled={code.length === 0}
        block
        testID="confirm-submit"
      />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  form: { gap: t.spacing.lg, padding: t.spacing.xl },
  result: { alignItems: 'center', gap: t.spacing.md, padding: t.spacing.xl },
  check: {
    width: t.layout.thumbSize + t.spacing.lg,
    height: t.layout.thumbSize + t.spacing.lg,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.success,
  },
  dueBox: {
    alignSelf: 'stretch',
    padding: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.successSoft,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.dangerSoft,
  },
}));
