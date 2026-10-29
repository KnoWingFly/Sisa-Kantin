import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button } from '@/components';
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
      <AppText variant="micro" color="textMuted" align="center">
        {t('orders.pickupCode')}
      </AppText>
      <AppText
        variant="code"
        align="center"
        selectable
        accessibilityLabel={t('orders.pickupCodeA11y', { code: code.split('').join(' ') })}
        testID="pickup-code"
      >
        {formatPickupCode(code)}
      </AppText>
      <AppText variant="caption" color="textMuted" align="center">
        {t('orders.showCodeHint')}
      </AppText>
      <View accessibilityLiveRegion="polite">
        <Button
          label={copied ? t('orders.copied') : t('orders.copyCode')}
          icon={copied ? 'check' : 'copy'}
          variant="ghost"
          align="center"
          onPress={() => void copy()}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  box: {
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.primarySoft,
  },
}));
