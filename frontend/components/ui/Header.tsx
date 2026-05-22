import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, touch, typography } from '@/theme/tokens';

type HeaderProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: ReactNode;
  backLabel?: string;
};

export default function Header({
  title,
  subtitle,
  onBack,
  rightSlot,
  backLabel = 'Go back',
}: HeaderProps) {
  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          hitSlop={8}
          style={styles.backButton}
        >
          <MaterialIcons name="arrow-back-ios-new" size={18} color={colors.text.secondary} />
        </Pressable>
      ) : (
        <View style={styles.sideSlot} />
      )}
      <View style={styles.titleSlot}>
        <Text numberOfLines={1} allowFontScaling style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} allowFontScaling style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={styles.sideSlot}>{rightSlot}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  backButton: {
    width: touch.target,
    height: touch.target,
    borderRadius: touch.target / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideSlot: {
    width: touch.target,
    height: touch.target,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSlot: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    color: colors.text.primary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.title,
    lineHeight: typography.lineHeight.title,
  },
  subtitle: {
    marginTop: 2,
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
});
