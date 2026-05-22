import { colors, spacing } from '@/theme/tokens';
import { StyleSheet, type ViewStyle, View } from 'react-native';

type DividerProps = {
  marginVertical?: number;
  style?: ViewStyle;
};

export default function Divider({ marginVertical = spacing.md, style }: DividerProps) {
  return <View style={[styles.base, { marginVertical }, style]} />;
}

const styles = StyleSheet.create({
  base: {
    height: 1,
    width: '100%',
    backgroundColor: colors.border.default,
  },
});
