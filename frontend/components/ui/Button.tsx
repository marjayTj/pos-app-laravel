import { colors, radius, touch, typography } from '@/theme/tokens';
import { type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md';

type ButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
};

const variantStyles: Record<
  ButtonVariant,
  {
    container: ViewStyle;
    containerPressed: ViewStyle;
    label: TextStyle;
  }
> = {
  primary: {
    container: {
      backgroundColor: colors.brand.primary,
      borderColor: colors.brand.primary,
    },
    containerPressed: { backgroundColor: colors.brand.primaryPressed },
    label: { color: colors.text.inverse },
  },
  secondary: {
    container: {
      backgroundColor: colors.surface,
      borderColor: colors.border.strong,
    },
    containerPressed: { backgroundColor: colors.border.subtle },
    label: { color: colors.text.secondary },
  },
  danger: {
    container: {
      backgroundColor: colors.status.danger,
      borderColor: colors.status.danger,
    },
    containerPressed: { backgroundColor: '#A60000' },
    label: { color: colors.text.inverse },
  },
  ghost: {
    container: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    containerPressed: { backgroundColor: colors.border.subtle },
    label: { color: colors.text.secondary },
  },
};

const sizeStyles: Record<ButtonSize, { container: ViewStyle; label: TextStyle }> = {
  sm: {
    container: { minHeight: touch.target, paddingHorizontal: 12, paddingVertical: 10 },
    label: { fontSize: typography.size.caption, lineHeight: typography.lineHeight.caption },
  },
  md: {
    container: { minHeight: touch.target, paddingHorizontal: 16, paddingVertical: 12 },
    label: { fontSize: typography.size.body, lineHeight: typography.lineHeight.body },
  },
};

export default function Button({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  size = 'md',
  fullWidth = true,
  icon,
  accessibilityLabel,
  accessibilityHint,
  style,
  textStyle,
}: ButtonProps) {
  const palette = variantStyles[variant];
  const sizeStyle = sizeStyles[size];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        palette.container,
        sizeStyle.container,
        !fullWidth ? styles.autoWidth : styles.fullWidth,
        pressed && !isDisabled ? palette.containerPressed : null,
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={palette.label.color} /> : null}
      {icon}
      <Text
        allowFontScaling
        style={[
          styles.label,
          sizeStyle.label,
          palette.label,
          loading ? styles.loadingGap : null,
          textStyle,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  autoWidth: {
    alignSelf: 'flex-start',
  },
  disabled: {
    opacity: 0.45,
  },
  label: {
    fontFamily: typography.family.semibold,
  },
  loadingGap: {
    marginLeft: 4,
  },
});
