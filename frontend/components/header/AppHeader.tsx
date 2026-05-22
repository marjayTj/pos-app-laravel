import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  leftSlot: React.ReactNode;
  rightSlot?: React.ReactNode;
};

const AppHeader = ({ leftSlot, rightSlot }: Props) => {
  return (
    <View style={styles.container}>
      <View style={styles.slot}>{leftSlot}</View>
      <View style={styles.slot}>{rightSlot}</View>
    </View>
  );
};

export default AppHeader;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 5,
  },
  slot: {
    minWidth: 28,
    minHeight: 28,
    justifyContent: 'center',
  },
});
