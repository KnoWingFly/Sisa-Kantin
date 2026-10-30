import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, useTheme, webBlur } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';

type SheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Sticky actions under the scrolling content. */
  footer?: React.ReactNode;
  testID?: string;
}>;

/**
 * Full-screen sheet on phones; a centred dialog on wide screens (DESIGN.md: menu form).
 * Escape / back closes it; the backdrop closes it on wide screens.
 */
export function Sheet({ visible, title, onClose, footer, testID, children }: SheetProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const content = (
    <>
      <View style={styles.header}>
        <AppText variant="titleLg" role="heading" aria-level={2} style={styles.title}>
          {title}
        </AppText>
        <IconButton icon="x" accessibilityLabel={t('common.close')} onPress={onClose} />
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </>
  );
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      // Web: no Modal animation. RN Web keeps the dialog hidden until a CSS animation ends,
      // which never happens in a paused (background) page.
      animationType={Platform.OS === 'web' ? 'none' : 'fade'}
      transparent
      statusBarTranslucent
    >
      <View style={[styles.backdrop, wide ? styles.backdropWide : null]}>
        {wide ? (
          <Pressable
            style={styles.backdropPress}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
        ) : null}
        {wide ? (
          // A plain View on wide screens: a centred dialog sized by its content (max 100%).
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
            edges={['top', 'bottom', 'left', 'right']}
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
  backdrop: { flex: 1, backgroundColor: t.colors.bg },
  backdropWide: {
    backgroundColor: t.colors.scrim,
    ...webBlur('scrim'),
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.xxl,
  },
  backdropPress: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  panel: { flex: 1, backgroundColor: t.colors.bg },
  // Not `flex: 0`: React Native Web turns that into `flex: 0 1 0%`, a zero basis that collapses
  // the dialog to 0px high. Size by content instead, capped at the screen.
  panelWide: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: 'auto',
    width: '100%',
    maxWidth: t.layout.maxFormWidth,
    maxHeight: '100%',
    minHeight: 0,
    borderRadius: t.radius.sheet,
    overflow: 'hidden',
    ...t.floating,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingLeft: t.spacing.lg,
    paddingRight: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  title: { flex: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: t.spacing.lg, gap: t.spacing.lg },
  footer: {
    padding: t.spacing.lg,
    gap: t.spacing.sm,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
}));
