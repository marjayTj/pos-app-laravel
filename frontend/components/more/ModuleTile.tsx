import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadows, spacing, touch, typography } from '@/theme/tokens';

type ModuleTileProps = {
  title: string;
  subtitle?: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  tone?: 'green' | 'blue' | 'orange' | 'slate';
};

const toneStyles: Record<
  NonNullable<ModuleTileProps['tone']>,
  { iconColor: string; iconBg: string; borderColor: string }
> = {
  green: { iconColor: '#15803d', iconBg: '#dcfce7', borderColor: '#BBF7D0' },
  blue: { iconColor: '#1d4ed8', iconBg: '#dbeafe', borderColor: '#BFDBFE' },
  orange: { iconColor: '#c2410c', iconBg: '#ffedd5', borderColor: '#FED7AA' },
  slate: { iconColor: '#475569', iconBg: '#e2e8f0', borderColor: '#CBD5E1' },
};

const ModuleTile = ({ title, subtitle, icon, onPress, tone = 'green' }: ModuleTileProps) => {
  const palette = toneStyles[tone];

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}`}
      style={({ pressed }) => [
        styles.tile,
        {
          width: '48%',
          borderColor: palette.borderColor,
        },
        pressed ? styles.tilePressed : null,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.iconBg }]}>
        <MaterialIcons name={icon} size={18} color={palette.iconColor} />
      </View>
      <Text allowFontScaling style={styles.title}>
        {title}
      </Text>
      <Text allowFontScaling style={styles.subtitle}>
        {subtitle ?? 'Open module'}
      </Text>
    </Pressable>
  );
};

export default ModuleTile;

const styles = StyleSheet.create({
  tile: {
    minHeight: 132,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.surface,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.card,
  },
  tilePressed: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  iconWrap: {
    width: touch.target,
    height: touch.target,
    borderRadius: touch.target / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 2,
    color: colors.text.primary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.bodyLarge,
    lineHeight: typography.lineHeight.bodyLarge,
  },
  subtitle: {
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
});
