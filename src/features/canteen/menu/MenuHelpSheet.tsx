import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, Icon, type IconName } from '@/components';
import { makeStyles } from '@/theme';

type MenuHelpSheetProps = {
  visible: boolean;
  onClose: () => void;
};

/**
 * Plain explanation of the two menu states and what an open offer means, reached from the `?` in
 * the header. It only explains existing rules; no new behaviour lives here.
 */
export function MenuHelpSheet({ visible, onClose }: MenuHelpSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet
      visible={visible}
      title={t('menu.helpTitle')}
      onClose={onClose}
      testID="menu-help-sheet"
      footer={<Button label={t('menu.helpDone')} block onPress={onClose} testID="menu-help-done" />}
    >
      <AppText color="textMuted">{t('menu.helpIntro')}</AppText>
      <HelpRow icon="circle-check" title={t('menu.helpActiveTitle')}>
        {t('menu.helpActiveBody')}
      </HelpRow>
      <HelpRow icon="eye-off" title={t('menu.helpInactiveTitle')}>
        {t('menu.helpInactiveBody')}
      </HelpRow>
      <HelpRow icon="tag" title={t('menu.helpOfferTitle')}>
        {t('menu.helpOfferBody')}
      </HelpRow>
      <HelpRow icon="trash-2" title={t('menu.helpDeleteTitle')}>
        {t('menu.helpDeleteBody')}
      </HelpRow>
    </BottomSheet>
  );
}

function HelpRow({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.iconTile} aria-hidden>
        <Icon name={icon} size="md" color="primaryText" />
      </View>
      <View style={styles.rowText}>
        <AppText variant="bodyStrong">{title}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {children}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  iconTile: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  rowText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
