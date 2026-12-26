import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../ThemeContext';
import type { ThemeColors } from '../theme';

interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 44 }: BrandMarkProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View
      style={[
        styles.mark,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
        },
      ]}
    >
      <Ionicons name="sparkles" size={size * 0.52} color={colors.onPrimary} />
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    mark: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
  });
}
