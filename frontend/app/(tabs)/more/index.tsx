import AppHeader from '@/components/header/AppHeader';
import NavbarBottom from '@/components/header/NavbarBottom';
import ModuleTile from '@/components/more/ModuleTile';
import { Button, Card, Divider } from '@/components/ui';
import { profile } from '@/constants/icons';
import { useAuth } from '@/context/auth';
import { colors, spacing, typography } from '@/theme/tokens';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter, type Href } from 'expo-router';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type MoreSectionItem = {
  title: string;
  subtitle: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  tone: 'green' | 'blue' | 'orange' | 'slate';
  route: Href;
  adminOnly?: boolean;
};

type MoreSection = {
  title: string;
  items: MoreSectionItem[];
};

const MORE_SECTIONS: MoreSection[] = [
  {
    title: 'Sales Reading',
    items: [
      {
        title: 'Tender',
        subtitle: 'Cash declaration',
        icon: 'point-of-sale',
        tone: 'green',
        route: '/(tabs)/more/sales-reading/tender-declaration',
      },
      {
        title: 'X-Reading',
        subtitle: 'Mid-shift totals',
        icon: 'receipt-long',
        tone: 'blue',
        route: '/(tabs)/more/sales-reading/x-reading',
      },
      {
        title: 'Z-Reading',
        subtitle: 'End of day close',
        icon: 'fact-check',
        tone: 'orange',
        route: '/(tabs)/more/sales-reading/z-reading',
      },
      {
        title: 'Receipts',
        subtitle: 'Reading history',
        icon: 'description',
        tone: 'slate',
        route: '/(tabs)/more/sales-reading/receipts',
      },
    ],
  },
  {
    title: 'Inventory',
    items: [
      {
        title: 'Incoming',
        subtitle: 'Add stock',
        icon: 'south-west',
        tone: 'green',
        route: '/(tabs)/more/inventory/incoming-items',
      },
      {
        title: 'Outgoing',
        subtitle: 'Deduct stock',
        icon: 'north-east',
        tone: 'orange',
        route: '/(tabs)/more/inventory/outgoing-items',
      },
      {
        title: 'Stock Moves',
        subtitle: 'Movement ledger',
        icon: 'sync-alt',
        tone: 'blue',
        route: '/(tabs)/more/inventory/stock-movement',
      },
    ],
  },
  {
    title: 'Reports',
    items: [
      {
        title: 'Sales Reports',
        subtitle: 'Ranking, totals, profit',
        icon: 'bar-chart',
        tone: 'green',
        route: '/(tabs)/more/reports/sales',
      },
      {
        title: 'Low Stocks',
        subtitle: 'At or below min',
        icon: 'warning-amber',
        tone: 'orange',
        route: {
          pathname: '/(tabs)/more/reports/[reportType]',
          params: { reportType: 'low-stocks' },
        },
      },
      {
        title: 'Over Stocks',
        subtitle: 'At or above max',
        icon: 'inventory',
        tone: 'blue',
        route: {
          pathname: '/(tabs)/more/reports/[reportType]',
          params: { reportType: 'over-stocks' },
        },
      },
      {
        title: 'Expiry Tracking',
        subtitle: 'Monitor expiry dates',
        icon: 'event-busy',
        tone: 'slate',
        route: {
          pathname: '/(tabs)/more/reports/[reportType]',
          params: { reportType: 'expiry-tracking' },
        },
      },
    ],
  },
  {
    title: 'Settings',
    items: [
      {
        title: 'Business',
        subtitle: 'Store settings',
        icon: 'store',
        tone: 'blue',
        route: '/(tabs)/more/settings/business-settings',
      },
      {
        title: 'Users',
        subtitle: 'Manage accounts',
        icon: 'groups',
        tone: 'green',
        route: '/(tabs)/more/settings/users',
        adminOnly: true,
      },
      {
        title: 'App Info',
        subtitle: 'App + DB summary',
        icon: 'info',
        tone: 'slate',
        route: '/(tabs)/more/settings/app-info',
      },
      {
        title: 'Change Date',
        subtitle: 'Set app business day',
        icon: 'event',
        tone: 'orange',
        route: '/(tabs)/more/change-date',
        adminOnly: true,
      },
      {
        title: 'DB Debug',
        subtitle: 'Inspect tables',
        icon: 'storage',
        tone: 'slate',
        route: '/(tabs)/more/db-debug',
      },
      {
        title: 'DB Zap',
        subtitle: 'Wipe records safely',
        icon: 'delete-forever',
        tone: 'orange',
        route: '/(tabs)/more/db-zap',
      },
    ],
  },
];

const More = () => {
  const router = useRouter();
  const { isAdmin, user, signOut } = useAuth();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <AppHeader
          leftSlot={<MaterialIcons name="menu" size={24} color="white" />}
          rightSlot={<Image source={profile} style={styles.avatar} resizeMode="contain" />}
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Card elevated>
            <Text allowFontScaling style={styles.cardLabel}>
              Signed In
            </Text>
            <Text allowFontScaling style={styles.userName}>
              {`${user?.name ?? 'Unknown'} (${user?.role ?? 'N/A'})`}
            </Text>
            <Text allowFontScaling style={styles.username}>{`@${user?.username ?? 'N/A'}`}</Text>
            <Divider marginVertical={spacing.sm} />
            <Button
              label="Sign Out"
              variant="secondary"
              size="sm"
              fullWidth={false}
              accessibilityHint="Returns to the sign in screen"
              onPress={() => {
                signOut();
                router.replace('/(auth)/SignIn');
              }}
            />
          </Card>

          {MORE_SECTIONS.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text allowFontScaling style={styles.sectionTitle}>
                {section.title}
              </Text>
              <View style={styles.grid}>
                {section.items
                  .filter((item) => !item.adminOnly || isAdmin)
                  .map((item, index) => (
                    <ModuleTile
                      key={`${section.title}-${item.title}-${index}`}
                      title={item.title}
                      subtitle={item.subtitle}
                      icon={item.icon}
                      tone={item.tone}
                      onPress={() => router.push(item.route)}
                    />
                  ))}
              </View>
            </View>
          ))}
        </ScrollView>

        <NavbarBottom />
      </View>
    </SafeAreaView>
  );
};

export default More;

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 110,
    gap: spacing.lg,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  cardLabel: {
    color: colors.text.muted,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    textTransform: 'uppercase',
  },
  userName: {
    marginTop: spacing.xs,
    color: colors.text.primary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.bodyLarge,
    lineHeight: typography.lineHeight.bodyLarge,
  },
  username: {
    marginTop: 2,
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.body,
    lineHeight: typography.lineHeight.body,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.text.muted,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
});
