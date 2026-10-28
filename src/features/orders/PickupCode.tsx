import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatPickupCode } from '@/lib/format';
import { colors, layout, radius, spacing, typography } from '@/theme';

/** Pickup code as large, readable text (no QR) with a copy action. */
export function PickupCode({ code }: { code: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await Clipboard.setStringAsync(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.caption}>{t('orders.pickupCode')}</Text>
      <Text
        style={styles.code}
        selectable
        accessibilityLabel={t('orders.pickupCodeA11y', { code: code.split('').join(' ') })}
        testID="pickup-code"
      >
        {formatPickupCode(code)}
      </Text>
      <Text style={styles.caption}>{t('orders.showCodeHint')}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copied ? t('orders.copied') : t('orders.copyCode')}
        onPress={() => void copy()}
        style={styles.copy}
      >
        <Text style={styles.copyLabel} accessibilityLiveRegion="polite">
          {copied ? t('orders.copied') : t('orders.copyCode')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
  },
  caption: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  code: { ...typography.code, color: colors.text, fontFamily: 'monospace' },
  copy: {
    minHeight: layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  copyLabel: { ...typography.label, color: colors.primary, textDecorationLine: 'underline' },
});
