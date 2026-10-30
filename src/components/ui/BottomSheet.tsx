import type { PropsWithChildren, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '@/theme';

import { AppText } from './AppText';
import { IconButton } from './IconButton';
import { MODAL_ANIMATION, useOverlayStyles } from './overlayStyles';

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  testID?: string;
}>;

/** Modal sheet from the bottom (top corners 24, scrim with blur on web). Escape, back and the scrim close it. */
export function BottomSheet({ visible, title, onClose, footer, testID, children }: BottomSheetProps) {
  const { t } = useTranslation();
  const o = useOverlayStyles();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      animationType={MODAL_ANIMATION}
      transparent
      statusBarTranslucent
    >
      <View style={[o.backdrop, o.end]}>
        <Pressable
          style={o.press}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <View
          style={[styles.panel, { paddingBottom: insets.bottom + theme.spacing.lg }]}
          role="dialog"
          aria-modal
          aria-label={title}
          testID={testID}
        >
          <View style={styles.handle} aria-hidden />
          <View style={o.header}>
            <AppText variant="titleLg" role="heading" aria-level={2} style={o.title}>
              {title}
            </AppText>
            <IconButton icon="x" accessibilityLabel={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.content}>{children}</View>
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  panel: {
    width: '100%',
    maxWidth: t.layout.columnWidth,
    maxHeight: t.layout.maxSheetHeight,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    paddingTop: t.spacing.sm,
    paddingHorizontal: t.layout.gutter,
    gap: t.spacing.md,
    ...t.floating,
  },
  handle: {
    alignSelf: 'center',
    width: t.spacing.xxxl,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: t.spacing.sm, paddingBottom: t.spacing.sm },
  footer: { gap: t.spacing.sm },
}));
