import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { makeStyles, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { MODAL_ANIMATION, useOverlayStyles } from './overlayStyles';

type DialogProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Action buttons, right-aligned (e.g. Batal and a danger Button). */
  footer?: ReactNode;
  /** Pass false while a request runs, so the scrim and Escape cannot dismiss the dialog. */
  dismissable?: boolean;
  /** Icon tile before the title (admin dialogs). */
  icon?: IconName;
  iconTone?: 'primary' | 'danger';
  /** Small line under the title. */
  subtitle?: string;
  /** Adds a round close button at the top right. */
  closeButton?: boolean;
  /** 'wide' is 520 instead of 440. */
  size?: 'md' | 'wide';
  /** The caller draws its own header (centered success dialogs); the title stays the accessible name. */
  hideHeader?: boolean;
  /** Content under the dialog card (a result card on the same scrim). */
  below?: ReactNode;
  testID?: string;
}>;

const TONES: Record<'primary' | 'danger', { bg: keyof ColorTokens; fg: keyof ColorTokens }> = {
  primary: { bg: 'primarySoft', fg: 'primaryText' },
  danger: { bg: 'dangerSoft', fg: 'danger' },
};

/** Centered modal dialog, 440 wide (520 wide), scrim with blur on web. */
export function Dialog({
  visible,
  title,
  onClose,
  footer,
  dismissable = true,
  icon,
  iconTone = 'primary',
  subtitle,
  closeButton = false,
  size = 'md',
  below,
  hideHeader = false,
  testID,
  children,
}: DialogProps) {
  const { t } = useTranslation();
  const o = useOverlayStyles();
  const styles = useStyles();
  const close = () => {
    if (dismissable) onClose();
  };
  const tone = TONES[iconTone];
  return (
    <Modal
      visible={visible}
      onRequestClose={close}
      animationType={MODAL_ANIMATION}
      transparent
      statusBarTranslucent
    >
      <View style={[o.backdrop, o.centered]}>
        <Pressable
          style={o.press}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <ScrollView
          style={styles.outer}
          contentContainerStyle={styles.outerContent}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[styles.panel, size === 'wide' ? styles.wide : null]}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            {hideHeader ? null : (
              <View style={styles.header}>
                {icon ? (
                  <View style={[styles.tile, tileColor(styles, iconTone)]}>
                    <Icon name={icon} size="lg" color={tone.fg} />
                  </View>
                ) : null}
                <View style={styles.titleBlock}>
                  <AppText variant="titleLg" role="heading" aria-level={2}>
                    {title}
                  </AppText>
                  {subtitle ? (
                    <AppText variant="labelSm" color="textMuted">
                      {subtitle}
                    </AppText>
                  ) : null}
                </View>
                {closeButton ? (
                  <IconButton
                    icon="x"
                    accessibilityLabel={t('common.close')}
                    onPress={close}
                    disabled={!dismissable}
                  />
                ) : null}
              </View>
            )}
            <View style={styles.content}>{children}</View>
            {footer ? <View style={o.footer}>{footer}</View> : null}
          </View>
          {below ? (
            <View style={[styles.panelBelow, size === 'wide' ? styles.wide : null]}>{below}</View>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function tileColor(styles: ReturnType<typeof useStyles>, tone: 'primary' | 'danger') {
  return tone === 'danger' ? styles.tileDanger : styles.tilePrimary;
}

const useStyles = makeStyles((t) => ({
  outer: { width: '100%', maxHeight: t.layout.maxSheetHeight, flexGrow: 0 },
  outerContent: { alignItems: 'center', gap: t.spacing.md },
  panel: {
    width: '100%',
    maxWidth: t.layout.dialogWidth,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.sheet,
    padding: t.spacing.xl,
    gap: t.spacing.lg,
    ...t.floating,
  },
  panelBelow: { width: '100%', maxWidth: t.layout.dialogWidth },
  wide: { maxWidth: t.layout.dialogWideWidth },
  header: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  titleBlock: { flex: 1, minWidth: 0 },
  tile: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tilePrimary: { backgroundColor: t.colors.primarySoft },
  tileDanger: { backgroundColor: t.colors.dangerSoft },
  content: { gap: t.spacing.md },
}));
