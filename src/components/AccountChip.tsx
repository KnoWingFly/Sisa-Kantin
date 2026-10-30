import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSession } from '@/features/auth/SessionProvider';
import { makeStyles } from '@/theme';

import { AppText } from './ui/AppText';
import { Avatar } from './ui/Avatar';

/** Signed-in identity at the bottom of a sidebar: initials, display name and role. */
export function AccountChip() {
  const { t } = useTranslation();
  const styles = useStyles();
  const { profile } = useSession();
  const name = profile?.display_name ?? '';
  return (
    <View style={styles.chip}>
      <Avatar name={name} size="sm" />
      <View style={styles.text}>
        <AppText variant="labelMd" numberOfLines={1}>
          {name}
        </AppText>
        {profile ? (
          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
            {t(`settings.roles.${profile.role}`)}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.sm,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surfaceAlt,
  },
  text: { flex: 1, minWidth: 0 },
}));
