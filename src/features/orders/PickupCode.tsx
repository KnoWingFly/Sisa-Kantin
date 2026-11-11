import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { AppText, Button, IconButton } from '@/components';
import { formatPickupCode } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

/**
 * Pickup code as large text in two groups of four plus a QR whose payload is exactly the code
 * string. The QR sits on a white tile with a quiet zone in both themes, so it scans in dark mode.
 * `compact` drops the QR for the reserve dock's inline success ticket: the code and one copy
 * control (the full QR stays in Pesanan).
 */
export function PickupCode({ code, compact = false }: { code: string; compact?: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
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

  if (compact) {
    return (
      <View style={styles.compactBox}>
        <AppText variant="labelSm" color="textMuted">
          {t('orders.showCodeLabel')}
        </AppText>
        <View style={styles.compactLine}>
          <AppText
            variant="titleLg"
            selectable
            accessibilityLabel={t('orders.pickupCodeA11y', { code: code.split('').join(' ') })}
            style={styles.compactCode}
            testID="pickup-code"
          >
            {formatPickupCode(code)}
          </AppText>
          <IconButton
            icon={copied ? 'check' : 'copy'}
            accessibilityLabel={copied ? t('orders.copied') : t('orders.copyCode')}
            tone={copied ? 'primary' : 'neutral'}
            onPress={() => void copy()}
          />
        </View>
        <View accessibilityLiveRegion="polite">
          {copied ? (
            <AppText variant="captionXs" color="success" align="right">
              {t('orders.copied')}
            </AppText>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <AppText variant="labelMd" color="textMuted" align="center">
        {t('orders.showCodeLabel')}
      </AppText>
      <View
        style={styles.qrTile}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('orders.qrA11y')}
        testID="pickup-qr"
      >
        <QRCode
          value={code}
          size={theme.layout.qrSize}
          color={theme.colors.qrInk}
          backgroundColor={theme.colors.qrPaper}
          quietZone={theme.layout.qrQuietZone}
          ecl="M"
        />
      </View>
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
  qrTile: {
    alignSelf: 'center',
    borderRadius: t.radius.thumb,
    overflow: 'hidden',
    backgroundColor: t.colors.qrPaper,
  },
  code: {
    alignItems: 'center',
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.surfaceAlt,
  },
  copy: { alignSelf: 'stretch' },
  compactBox: {
    gap: t.spacing.xs / 2,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.surfaceAlt,
  },
  compactLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  compactCode: { flex: 1, letterSpacing: 2, fontVariant: ['tabular-nums'] },
}));
