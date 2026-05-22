import { Text, Pressable, StyleSheet, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { type Href, usePathname, useRouter } from 'expo-router';
import { colors, radius, spacing, typography } from '@/theme/tokens';

type NavItem = {
  key: string;
  label: string;
  iconName: keyof typeof MaterialIcons.glyphMap;
  href: Href;
  path: string;
};

const navItems: NavItem[] = [
  {
    key: 'reports',
    label: 'Reports',
    iconName: 'bar-chart',
    href: '/(tabs)/reports',
    path: '/reports',
  },
  {
    key: 'today',
    label: 'Today',
    iconName: 'today',
    href: '/(tabs)/today',
    path: '/today',
  },
  {
    key: 'counter',
    label: 'Counter',
    iconName: 'point-of-sale',
    href: '/(tabs)/counter',
    path: '/counter',
  },
  {
    key: 'items',
    label: 'Items',
    iconName: 'inventory-2',
    href: '/(tabs)/items',
    path: '/items',
  },
  {
    key: 'more',
    label: 'More',
    iconName: 'apps',
    href: '/(tabs)/more',
    path: '/more',
  },
];

type Props = {
  className?: string;
};

const NavbarBottom = ({ className = '' }: Props) => {
  const router = useRouter();
  const pathname = usePathname();
  const activePath =
    navItems.find((item) => pathname === item.path || pathname === item.href)?.path ?? '/reports';

  return (
    <View style={styles.wrapper} className={className}>
      {navItems.map((item) => {
        const isActive = item.path === activePath;
        return (
          <Pressable
            key={item.key}
            onPress={() => {
              router.push(item.href);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Open ${item.label}`}
            style={({ pressed }) => [
              styles.item,
              isActive ? styles.itemActive : null,
              pressed ? styles.itemPressed : null,
            ]}
          >
            <MaterialIcons
              name={item.iconName}
              size={20}
              color={isActive ? colors.brand.primary : colors.text.muted}
            />
            <Text allowFontScaling style={[styles.label, isActive ? styles.labelActive : null]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

export default NavbarBottom;

const styles = StyleSheet.create({
  wrapper: {
    height: 72,
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingHorizontal: spacing.xs,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  item: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 2,
  },
  itemActive: {
    backgroundColor: colors.brand.primarySurface,
  },
  itemPressed: {
    opacity: 0.75,
  },
  label: {
    color: colors.text.muted,
    fontFamily: typography.family.medium,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  labelActive: {
    color: colors.brand.primary,
    fontFamily: typography.family.semibold,
  },
});
