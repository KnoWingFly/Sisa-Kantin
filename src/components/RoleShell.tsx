import { router, usePathname, type Href } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useNotificationsRealtime } from '@/features/notifications/useNotificationsRealtime';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles } from '@/theme';

import { AccountChip } from './AccountChip';
import type { IconName } from './ui/Icon';
import { SidebarView, type SideItem } from './ui/NavBars';

type NavDef = {
  key: string;
  label: string;
  icon: IconName;
  href: Href;
  /** Path prefix that marks this item active (longest prefix wins; the first item is the fallback). */
  prefix: string;
};

/**
 * Student and canteen layouts (DESIGN.md section 8). Phones and tablets: the screens' own bottom
 * bar; tablet and desktop page content expands to the shared responsive caps. Desktop (1024 and up):
 * a 240px sidebar with the role's navigation and
 * the account chip, content to its right. The sidebar follows the URL, so pushed screens (offer
 * detail, forms, Prediksi) keep it and highlight their parent item.
 */
export function RoleShell({ role, children }: PropsWithChildren<{ role: 'student' | 'canteen' }>) {
  const { t } = useTranslation();
  const styles = useStyles();
  const { breakpoint } = useBreakpoint();
  const pathname = usePathname();
  useNotificationsRealtime();
  if (breakpoint !== 'desktop') return <View style={styles.full}>{children}</View>;

  const base = `/${role}`;
  const defs: NavDef[] =
    role === 'student'
      ? [
          { key: 'home', label: t('nav.home'), icon: 'house', href: '/student', prefix: base },
          {
            key: 'orders',
            label: t('nav.orders'),
            icon: 'ticket',
            href: '/student/orders',
            prefix: `${base}/orders`,
          },
          {
            key: 'impact',
            label: t('nav.impact'),
            icon: 'leaf',
            href: '/student/impact',
            prefix: `${base}/impact`,
          },
          {
            key: 'settings',
            label: t('nav.account'),
            icon: 'user',
            href: '/student/settings',
            prefix: `${base}/settings`,
          },
        ]
      : [
          { key: 'home', label: t('nav.home'), icon: 'house', href: '/canteen', prefix: base },
          {
            key: 'log',
            label: t('nav.dailyLog'),
            icon: 'clipboard-list',
            href: '/canteen/log',
            prefix: `${base}/log`,
          },
          {
            key: 'offers',
            label: t('nav.offers'),
            icon: 'tag',
            href: '/canteen/offers',
            prefix: `${base}/offers`,
          },
          {
            key: 'confirm',
            label: t('nav.confirm'),
            icon: 'hash',
            href: '/canteen/confirm',
            prefix: `${base}/confirm`,
          },
          {
            key: 'menu',
            label: t('nav.menu'),
            icon: 'utensils',
            href: '/canteen/menu',
            prefix: `${base}/menu`,
          },
          {
            key: 'settings',
            label: t('nav.account'),
            icon: 'user',
            href: '/canteen/settings',
            prefix: `${base}/settings`,
          },
        ];
  const matches = defs.filter((d) => pathname === d.prefix || pathname.startsWith(`${d.prefix}/`));
  const activeKey = (matches.sort((a, b) => b.prefix.length - a.prefix.length)[0] ?? defs[0])?.key;
  const items: SideItem[] = defs.map((d) => ({
    key: d.key,
    label: d.label,
    icon: d.icon,
    focused: d.key === activeKey,
    onPress: () => router.navigate(d.href),
    testID: `side-${d.key}`,
  }));
  return (
    <View style={styles.row}>
      <SidebarView items={items} footer={<AccountChip />} />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  full: { flex: 1, backgroundColor: t.colors.bg },
  row: { flex: 1, flexDirection: 'row', backgroundColor: t.colors.bg },
  content: { flex: 1, minWidth: 0 },
}));
