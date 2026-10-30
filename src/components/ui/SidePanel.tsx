import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { MODAL_ANIMATION, useOverlayStyles } from './overlayStyles';

type SidePanelProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  subtitle?: string;
  /** Small line with a dot above the title. */
  eyebrow?: string;
  onClose: () => void;
  /** Sticky actions at the bottom (primary and cancel). */
  footer?: ReactNode;
  /** Pass false while a request runs so Escape and the scrim cannot dismiss the panel. */
  dismissable?: boolean;
  testID?: string;
}>;

/**
 * Admin form panel: slides in on the right, 480 wide, from 1024px up; a full-screen sheet below.
 * Escape (web) and the close button dismiss it.
 */
export function SidePanel({
  visible,
  title,
  subtitle,
  eyebrow,
  onClose,
  footer,
  dismissable = true,
  testID,
  children,
}: SidePanelProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const o = useOverlayStyles();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const close = () => {
    if (dismissable) onClose();
  };
  const content = (
    <>
      <View style={[o.header, styles.header]}>
        <View style={o.title}>
          {eyebrow ? (
            <View style={styles.eyebrow}>
              <View style={styles.eyebrowDot} />
              <AppText variant="captionXs" color="textMuted" style={styles.upper}>
                {eyebrow}
              </AppText>
            </View>
          ) : null}
          <AppText variant="titleLg" role="heading" aria-level={2}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="labelSm" color="textMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <IconButton
          icon="x"
          accessibilityLabel={t('common.close')}
          onPress={close}
          disabled={!dismissable}
        />
      </View>
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>{children}</View>
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
  return (
    <Modal
      visible={visible}
      onRequestClose={close}
      animationType={MODAL_ANIMATION}
      transparent
      statusBarTranslucent
    >
      <View style={[o.backdrop, wide ? o.right : null]}>
        {wide ? (
          <Pressable
            style={o.press}
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        ) : null}
        {wide ? (
          <View
            style={[styles.panel, styles.panelWide]}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            {content}
          </View>
        ) : (
          <SafeAreaView
            style={styles.panel}
            role="dialog"
            aria-modal
            aria-label={title}
            testID={testID}
          >
            {content}
          </SafeAreaView>
        )}
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  panel: { flex: 1, backgroundColor: t.colors.surface, width: '100%' },
  panelWide: { maxWidth: t.layout.panelWidth, ...t.floating },
  header: { padding: t.spacing.xl, paddingBottom: t.spacing.md, alignItems: 'flex-start' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  eyebrowDot: {
    width: t.spacing.sm - t.spacing.xs / 2,
    height: t.spacing.sm - t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
  upper: { textTransform: 'uppercase' },
  scroll: { flex: 1 },
  content: { padding: t.spacing.xl, paddingTop: t.spacing.sm, gap: t.spacing.lg },
  footer: { padding: t.spacing.xl, gap: t.spacing.sm },
}));
