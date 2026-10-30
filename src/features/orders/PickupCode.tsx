import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button } from '@/components';
import { formatPickupCode } from '@/lib/format';
import { makeStyles } from '@/theme';

/** Pickup code as large text in two groups of four (no QR), with the cashier hint and a copy action. */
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
      <AppText variant="labelMd" color="textMuted" align="center">
        {t('orders.showCodeLabel')}
      </AppText>
      <View style={styles.code}>
        <AppText
          variant="code"
          align="center"
          selectable
          accessibilityLabel={t('orders.pickupCodeA11y', { code: code.split('').join(' ') })}
          testID="pickup-code"
        >
          {formatPickupCode(code)}
        </AppText>
      </View>
      <View accessibilityLiveRegion="polite" style={styles.copy}>
        <Button
          label={copied ? t('orders.copied') : t('orders.copyCode')}
          icon={copied ? 'check' : 'copy'}
          variant="secondary"
          size="compact"
          block
          onPress={() => void copy()}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: { gap: t.spacing.md },
  code: {
    alignItems: 'center',
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.surfaceAlt,
  },
  copy: { alignSelf: 'stretch' },
}));
