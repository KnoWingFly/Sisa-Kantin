import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Icon } from '@/components';
import { makeStyles } from '@/theme';

import { StatusPill } from '../StatusPill';

type CanteenPreviewProps = {
  name: string;
  location: string;
  loginId: string;
  active: boolean;
};

/**
 * Honest live preview of the form state: no invented photo, no invented numbers. Empty fields say
 * they are still empty instead of showing examples.
 */
export function CanteenPreview({ name, location, loginId, active }: CanteenPreviewProps) {
  const { t } = useTranslation();
  const styles = useStyles();
  return (
    <Card tone="soft" padding="lg">
      <AppText variant="captionXs" color="textMuted" style={styles.upper}>
        {t('admin.form.previewTitle')}
      </AppText>
      <View style={styles.identity}>
        <View style={styles.tile}>
          <Icon name="store" color={active ? 'primaryText' : 'textMuted'} />
        </View>
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <AppText
              variant="bodyStrong"
              color={name.trim() ? 'text' : 'textMuted'}
              numberOfLines={1}
              style={styles.flex}
            >
              {name.trim() || t('admin.form.previewEmptyName')}
            </AppText>
            <StatusPill
              label={active ? t('admin.list.statusActive') : t('admin.list.statusInactive')}
              tone={active ? 'success' : 'neutral'}
            />
          </View>
          <AppText variant="labelSm" color="textMuted" numberOfLines={2}>
            {location.trim() || t('admin.form.previewEmptyLocation')}
          </AppText>
        </View>
      </View>
      <View style={styles.loginRow}>
        <Icon name="key-round" size="sm" color="textMuted" />
        <AppText variant="labelSm" color="textMuted">
          {t('admin.form.loginId')}
        </AppText>
        <AppText
          variant="labelMd"
          color={loginId.trim() ? 'text' : 'textMuted'}
          selectable
          style={styles.flex}
        >
          {loginId.trim() || t('admin.form.previewEmptyLogin')}
        </AppText>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  upper: { textTransform: 'uppercase' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  tile: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.thumb,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  flex: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.md,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
}));
