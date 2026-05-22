import { colors, radius, shadows, spacing } from '@/theme/tokens';
import { type ReactNode } from 'react';
import { StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

type CardVariant = 'default' | 'info' | 'success' | 'warning' | 'danger';
type CardPadding = 'none' | 'sm' | 'md' | 'lg';

type CardProps = {
  children: ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
};

const variantStyles: Record<CardVariant, { backgroundColor: string; borderColor: string }> = {
  default: { backgroundColor: colors.surface, borderColor: colors.border.default },
  info: { backgroundColor: colors.status.infoSurface, borderColor: '#BFDBFE' },
  success: { backgroundColor: colors.status.successSurface, borderColor: '#BBF7D0' },
  warning: { backgroundColor: colors.status.warningSurface, borderColor: '#FED7AA' },
  danger: { backgroundColor: colors.status.dangerSurface, borderColor: '#FECACA' },
};

const paddingStyles: Record<CardPadding, { padding: number }> = {
  none: { padding: 0 },
  sm: { padding: spacing.sm },
  md: { padding: spacing.md },
  lg: { padding: spacing.lg },
};

export default function Card({
  children,
  variant = 'default',
  padding = 'md',
  elevated = false,
  style,
}: CardProps) {
  const tone = variantStyles[variant];

  return (
    <View
      style={[styles.base, tone, paddingStyles[padding], elevated ? shadows.card : null, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },
});
