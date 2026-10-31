import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  BottomSheet,
  Button,
  Icon,
  PressableScale,
  Toast,
  type IconName,
} from '@/components';
import { displayLogin } from '@/config/auth';
import { useSession } from '@/features/auth/SessionProvider';
import { ChangePasswordSheet } from '@/features/settings/ChangePasswordSheet';
import { OptionRow } from '@/features/settings/OptionRow';
import { useLanguageSetting } from '@/features/settings/useLanguageSetting';
import { isAppLanguage, SUPPORTED_LANGUAGES, type AppLanguage } from '@/i18n';
import { formatDate } from '@/lib/format';
import { THEME_PREFERENCES, makeStyles, useThemePreference, type ThemePreference } from '@/theme';

import { AdminPage } from './AdminPage';
import { StatusPill } from './StatusPill';

type Sheet = 'language' | 'theme' | 'password' | null;

function SettingRow({
  icon,
  label,
  sub,
  value,
  action,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  sub: string;
  value?: string;
  action: string;
  onPress: () => void;
  testID?: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Icon name={icon} color="primaryText" />
      </View>
      <View style={styles.grow}>
        <AppText variant="labelMd">{label}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {sub}
        </AppText>
      </View>
      {value ? (
        <View style={styles.value}>
          <AppText variant="labelSm" color="primaryText">
            {value}
          </AppText>
        </View>
      ) : null}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${action}`}
        onPress={onPress}
        style={styles.change}
        testID={testID}
      >
        <AppText variant="labelMd" color="primaryText">
          {action}
        </AppText>
      </PressableScale>
    </View>
  );
}

/** Akun admin ("Pengaturan akun"): profile, language and theme, password and sign out. */
export function AdminAccountScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const { session, profile, signOut } = useSession();
  const { preference, setPreference } = useThemePreference();
  const { changeLanguage, saveError } = useLanguageSetting();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const language: AppLanguage = isAppLanguage(i18n.language) ? i18n.language : 'id';
  const languageLabels: Record<AppLanguage, string> = {
    id: t('settings.languageId'),
    en: t('settings.languageEn'),
  };
  const themeLabels: Record<ThemePreference, string> = {
    system: t('settings.themeSystem'),
    light: t('settings.themeLight'),
    dark: t('settings.themeDark'),
  };
  const login = displayLogin(session?.user.email);
  const since = session?.user.created_at
    ? formatDate(session.user.created_at.slice(0, 10), i18n.language)
    : null;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AdminPage title={t('admin.account.title')} subtitle={t('admin.account.subtitle')}>
      {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}

      {profile ? (
        <View style={styles.card} testID="account-profile">
          <View style={styles.profile}>
            <View>
              <Avatar name={profile.display_name} size="lg" />
              <View style={styles.badge}>
                <Icon name="check" size="xs" color="onPrimary" />
              </View>
            </View>
            <View style={styles.grow}>
              <View style={styles.nameRow}>
                <AppText variant="titleLg" numberOfLines={2} style={styles.shrink}>
                  {profile.display_name}
                </AppText>
                <StatusPill label={t(`settings.roles.${profile.role}`)} tone="primary" plain />
              </View>
              {login ? (
                <View style={styles.meta}>
                  <Icon name="user" size="sm" color="textMuted" />
                  <AppText variant="labelMd" color="textMuted" numberOfLines={1}>
                    {login}
                  </AppText>
                </View>
              ) : null}
            </View>
            {since ? (
              <View style={styles.since}>
                <AppText variant="labelSm" color="textMuted">
                  {t('admin.account.since')}
                </AppText>
                <AppText variant="bodyStrong">{since}</AppText>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.twoCol}>
        <View style={[styles.card, styles.col]}>
          <View style={styles.cardHead}>
            <View style={styles.headIcon}>
              <Icon name="sliders-horizontal" color="primaryText" />
            </View>
            <View style={styles.flex}>
              <AppText variant="titleMd">{t('admin.account.appearance')}</AppText>
              <AppText variant="labelSm" color="textMuted">
                {t('admin.account.appearanceSub')}
              </AppText>
            </View>
          </View>
          <SettingRow
            icon="globe"
            label={t('admin.account.language')}
            sub={t('admin.account.languageSub')}
            value={languageLabels[language]}
            action={t('admin.account.change')}
            onPress={() => setSheet('language')}
            testID="row-language"
          />
          <SettingRow
            icon="sun"
            label={t('admin.account.theme')}
            sub={t('admin.account.themeSub')}
            value={themeLabels[preference]}
            action={t('admin.account.change')}
            onPress={() => setSheet('theme')}
            testID="row-theme"
          />
        </View>
        <View style={[styles.card, styles.col]}>
          <View style={styles.cardHead}>
            <View style={styles.headIcon}>
              <Icon name="shield" color="primaryText" />
            </View>
            <View style={styles.flex}>
              <AppText variant="titleMd">{t('admin.account.security')}</AppText>
              <AppText variant="labelSm" color="textMuted">
                {t('admin.account.securitySub')}
              </AppText>
            </View>
          </View>
          <SettingRow
            icon="lock-keyhole"
            label={t('admin.account.password')}
            sub={t('admin.account.passwordSub')}
            action={t('admin.account.changePassword')}
            onPress={() => setSheet('password')}
            testID="row-password"
          />
        </View>
      </View>

      <View style={styles.signOut}>
        <View style={styles.signOutIcon}>
          <Icon name="log-out" color="danger" />
        </View>
        <View style={styles.grow}>
          <AppText variant="titleMd" color="dangerText">
            {t('admin.account.signOutTitle')}
          </AppText>
          <AppText variant="labelMd" color="dangerText">
            {t('admin.account.signOutSub')}
          </AppText>
        </View>
        <Button
          label={signingOut ? t('common.loading') : t('admin.account.signOut')}
          icon="power"
          variant="danger"
          size="compact"
          onPress={() => void handleSignOut()}
          testID="sign-out"
        />
      </View>

      <BottomSheet
        visible={sheet === 'language'}
        title={t('settings.language')}
        onClose={() => setSheet(null)}
      >
        <View accessibilityRole="radiogroup" style={styles.options}>
          {SUPPORTED_LANGUAGES.map((value) => (
            <OptionRow
              key={value}
              label={languageLabels[value]}
              selected={value === language}
              onPress={() => {
                void changeLanguage(value);
                setSheet(null);
              }}
              testID={`language-${value}`}
            />
          ))}
        </View>
        {saveError ? (
          <AppText variant="labelSm" color="danger">
            {t('settings.languageSaveError')}
          </AppText>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'theme'}
        title={t('settings.theme')}
        onClose={() => setSheet(null)}
      >
        <View accessibilityRole="radiogroup" style={styles.options}>
          {THEME_PREFERENCES.map((value) => (
            <OptionRow
              key={value}
              label={themeLabels[value]}
              selected={value === preference}
              onPress={() => {
                setPreference(value);
                setSheet(null);
              }}
              testID={`theme-${value}`}
            />
          ))}
        </View>
      </BottomSheet>

      <ChangePasswordSheet
        visible={sheet === 'password'}
        onClose={() => setSheet(null)}
        onChanged={() => setToast(t('settings.passwordChanged'))}
      />
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  // In wrapping rows: take the free space, but wrap below the other items instead of shrinking
  // to a sliver on phones.
  grow: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.headerTitleMin,
    minWidth: 0,
    gap: t.spacing.xs / 2,
  },
  shrink: { flexShrink: 1 },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.xl,
    gap: t.spacing.md,
    ...t.elevation,
  },
  profile: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg, flexWrap: 'wrap' },
  badge: {
    position: 'absolute',
    right: -t.spacing.xs,
    bottom: -t.spacing.xs,
    width: t.layout.icon.lg,
    height: t.layout.icon.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
    borderWidth: t.spacing.xs / 2,
    borderColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexWrap: 'wrap' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  since: { gap: t.spacing.xs / 2 },
  twoCol: { flexDirection: 'row', gap: t.spacing.lg, flexWrap: 'wrap' },
  // flexShrink lets the 440 basis shrink to the phone width (React Native defaults it to 0).
  col: { flexGrow: 1, flexShrink: 1, flexBasis: t.layout.dialogWidth, minWidth: 0 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    marginBottom: t.spacing.xs,
  },
  headIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surfaceAlt,
    flexWrap: 'wrap',
  },
  rowIcon: {
    width: t.layout.iconTile,
    height: t.layout.iconTile,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primarySoft,
  },
  change: {
    minHeight: t.layout.chipHeight,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
    padding: t.spacing.xl,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.dangerSoft,
  },
  signOutIcon: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: { gap: t.spacing.sm },
}));
