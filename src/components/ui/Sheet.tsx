import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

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
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType="fade"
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
        <SafeAreaView
          style={[styles.panel, wide ? styles.panelWide : null]}
          edges={wide ? [] : ['top', 'bottom', 'left', 'right']}
          role="dialog"
          aria-modal
          aria-label={title}
          testID={testID}
        >
          <View style={styles.header}>
            <AppText variant="title2" role="heading" aria-level={2} style={styles.title}>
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
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  backdrop: { flex: 1, backgroundColor: t.colors.bg },
  backdropWide: {
    backgroundColor: t.colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: t.spacing.xxl,
  },
  backdropPress: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  panel: { flex: 1, backgroundColor: t.colors.bg },
  panelWide: {
    flex: 0,
    width: '100%',
    maxWidth: t.layout.maxFormWidth,
    maxHeight: '100%',
    borderRadius: t.radius.xl,
    overflow: 'hidden',
    ...t.elevation,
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
