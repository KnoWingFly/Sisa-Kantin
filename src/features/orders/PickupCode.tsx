import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { formatPickupCode } from '@/lib/format';
import { makeStyles } from '@/theme';

/** Pickup code as large, readable text (no QR) with a copy action. */
export function PickupCode({ code }: { code: string }) {
  const styles = useStyles();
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

const useStyles = makeStyles((t) => ({
  box: {
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.lg,
    borderWidth: 2,
    borderColor: t.colors.primary,
    borderStyle: 'dashed',
  },
  caption: { ...t.type.caption, color: t.colors.textMuted, textAlign: 'center' },
  code: { ...t.type.code, color: t.colors.text },
  copy: {
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
  },
  copyLabel: { ...t.type.label, color: t.colors.primary, textDecorationLine: 'underline' },
}));
