import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, Button, Icon, StatusChip, type IconName } from '@/components';
import { displayLogin } from '@/config/auth';
import { useSession } from '@/features/auth/SessionProvider';
import { canteenKeys, fetchCanteen } from '@/features/canteen/api';
import { formatDate } from '@/lib/format';
import { makeStyles } from '@/theme';

import { EditNameSheet } from './EditNameSheet';

type AccountIdentityProps = {
  /** Confirmation after the display name was saved (the page owns the toast). */
  onToast: (message: string) => void;
};

type Detail = { icon: IconName; label: string; value: string };

/**
 * Who the account belongs to: avatar, name, primary role chip, login, join date and, for canteen
 * accounts, the canteen and its location. The name is editable in place; everything shown comes
 * from the session or the database, never invented.
 */
export function AccountIdentity({ onToast }: AccountIdentityProps) {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { session, profile, refetchProfile } = useSession();
  const [editing, setEditing] = useState(false);
  // Each opening gets a fresh dialog state, without a setState-in-effect reset.
  const [editKey, setEditKey] = useState(0);

  const canteenId = profile?.canteen_id ?? null;
  const canteen = useQuery({
    queryKey: canteenKeys.info,
    queryFn: () => fetchCanteen(canteenId as string),
    enabled: Boolean(canteenId),
    staleTime: Infinity,
  });

  if (!profile) return null;

  const email = session?.user.email ?? '';
  const login = profile.role === 'student' ? email : displayLogin(email);
  const joined = session?.user.created_at
    ? formatDate(session.user.created_at.slice(0, 10), i18n.language)
    : null;

  const details: Detail[] = [];
  if (joined) details.push({ icon: 'calendar-days', label: t('settings.joined'), value: joined });
  if (canteenId) {
    if (canteen.data?.name) {
      details.push({
        icon: 'store',
        label: t('settings.canteenName'),
        value: canteen.data.name,
      });
    }
    if (canteen.data?.location) {
      details.push({
        icon: 'map-pin',
        label: t('settings.canteenLocation'),
        value: canteen.data.location,
      });
    }
  }

  return (
    <View style={styles.root} testID="account-profile">
      <View style={styles.top}>
        <View style={styles.avatarRing}>
          <Avatar name={profile.display_name} size="lg" />
        </View>
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <AppText variant="titleLg" numberOfLines={2} style={styles.name}>
              {profile.display_name}
            </AppText>
            <StatusChip tone="primary" label={t(`settings.roles.${profile.role}`)} />
          </View>
          {login ? (
            <View style={styles.loginRow}>
              <Icon name="at-sign" size="sm" color="textMuted" />
              <AppText variant="labelSm" color="textMuted" numberOfLines={1} style={styles.login}>
                {login}
              </AppText>
            </View>
          ) : null}
        </View>
        <Button
          label={t('settings.editName')}
          icon="pencil"
          variant="secondary"
          size="compact"
          onPress={() => {
            setEditKey((key) => key + 1);
            setEditing(true);
          }}
          testID="account-edit-name"
        />
      </View>

      {details.length ? (
        <View style={styles.details}>
          {details.map((detail) => (
            <View key={detail.label} style={styles.detail}>
              <Icon name={detail.icon} size="sm" color="primaryText" />
              <View style={styles.detailCopy}>
                <AppText variant="captionXs" color="textMuted">
                  {detail.label}
                </AppText>
                <AppText variant="bodyMedium" numberOfLines={2}>
                  {detail.value}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <EditNameSheet
        key={editKey}
        visible={editing}
        userId={profile.id}
        currentName={profile.display_name}
        onClose={() => setEditing(false)}
        onSaved={() => {
          refetchProfile();
          onToast(t('settings.nameSaved'));
        }}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.lg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.md,
  },
  avatarRing: {
    padding: t.spacing.xs - t.layout.hairline,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.hairline * 2,
    borderColor: t.colors.primary,
    backgroundColor: t.colors.surface,
  },
  identity: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.accountDetailWidth,
    minWidth: 0,
    gap: t.spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  name: { flexShrink: 1 },
  loginRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  login: { flexShrink: 1 },
  details: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: t.spacing.lg,
    paddingTop: t.spacing.lg,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    flexGrow: 1,
    flexBasis: t.layout.accountDetailWidth,
    minWidth: 0,
  },
  detailCopy: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
