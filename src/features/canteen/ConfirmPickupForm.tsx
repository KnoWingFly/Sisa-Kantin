import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TextInput, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components';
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
      <View style={styles.success} testID="confirm-success">
        <Text style={styles.successTitle} role="alert">
          {t('confirm.success')}
        </Text>
        <Text style={styles.body}>
          {t('confirm.summary', { title: result.listing_title, count: result.quantity })}
        </Text>
        <Text style={styles.due} testID="confirm-due">
          {t('confirm.amountDue', { total: formatRupiah(result.total_due) })}
        </Text>
        <Button label={t('confirm.next')} onPress={next} testID="confirm-next" />
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label} nativeID="confirm-label">
        {t('confirm.codeLabel')}
      </Text>
      <TextInput
        ref={inputRef}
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
        accessibilityLabel={t('confirm.codeLabel')}
        aria-invalid={error ? true : undefined}
        style={[styles.input, error ? styles.inputError : null]}
        testID="confirm-input"
        autoFocus
      />
      {code.length > 0 ? (
        <Text style={styles.preview} testID="confirm-preview">
          {formatPickupCode(code)}
        </Text>
      ) : null}
      {error ? (
        <Text style={styles.error} role="alert" testID="confirm-error">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('confirm.submit')}
        onPress={() => void submit()}
        loading={submitting}
        disabled={code.length === 0}
        testID="confirm-submit"
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  form: { gap: t.spacing.md },
  label: { ...t.type.label, color: t.colors.text },
  input: {
    ...t.type.code,
    fontSize: 28,
    minHeight: t.layout.minTouchTarget + 16,
    textAlign: 'center',
    borderWidth: 2,
    borderColor: t.colors.border,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
  inputError: { borderColor: t.colors.danger },
  preview: { ...t.type.caption, color: t.colors.textMuted, textAlign: 'center' },
  error: { ...t.type.body, color: t.colors.danger },
  success: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.successSoft,
  },
  successTitle: { ...t.type.title3, color: t.colors.success },
  body: { ...t.type.body, color: t.colors.text },
  due: { ...t.type.title1, color: t.colors.text },
}));
