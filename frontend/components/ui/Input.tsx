import { colors, radius, spacing, touch, typography } from '@/theme/tokens';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
  View,
} from 'react-native';

type InputProps = TextInputProps & {
  label?: string;
  helperText?: string;
  errorText?: string;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
};

export default function Input({
  label,
  helperText,
  errorText,
  containerStyle,
  inputStyle,
  onFocus,
  onBlur,
  accessibilityLabel,
  ...props
}: InputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(errorText);

  return (
    <View style={containerStyle}>
      {label ? (
        <Text allowFontScaling style={styles.label}>
          {label}
        </Text>
      ) : null}
      <TextInput
        {...props}
        allowFontScaling
        accessibilityLabel={accessibilityLabel ?? label}
        placeholderTextColor={colors.text.muted}
        style={[
          styles.input,
          hasError ? styles.inputError : null,
          isFocused && !hasError ? styles.inputFocused : null,
          inputStyle,
        ]}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
      />
      {errorText ? (
        <Text allowFontScaling style={styles.error}>
          {errorText}
        </Text>
      ) : helperText ? (
        <Text allowFontScaling style={styles.helper}>
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    marginBottom: spacing.xs,
    color: colors.text.secondary,
    fontFamily: typography.family.semibold,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  input: {
    minHeight: touch.target,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    color: colors.text.primary,
    fontFamily: typography.family.regular,
    fontSize: typography.size.bodyLarge,
    lineHeight: typography.lineHeight.bodyLarge,
  },
  inputFocused: {
    borderColor: colors.brand.primary,
  },
  inputError: {
    borderColor: colors.status.danger,
  },
  helper: {
    marginTop: spacing.xs,
    color: colors.text.muted,
    fontFamily: typography.family.regular,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
  error: {
    marginTop: spacing.xs,
    color: colors.status.danger,
    fontFamily: typography.family.medium,
    fontSize: typography.size.caption,
    lineHeight: typography.lineHeight.caption,
  },
});
