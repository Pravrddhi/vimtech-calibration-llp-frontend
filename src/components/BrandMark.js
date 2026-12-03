import React from 'react';
import { View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import styles from '../styles';

export default function BrandMark({ compact = false, narrow = false, size }) {
  const markSize = size || (compact ? (narrow ? 42 : 54) : 82);
  const innerSize = size ? Math.round(size * 0.46) : compact ? (narrow ? 20 : 25) : 38;

  return (
    <View
      style={[
        styles.logoMark,
        compact && styles.logoMarkCompact,
        narrow && styles.logoMarkNarrow,
        size ? { width: size * 1.35, height: size * 1.35 } : null,
      ]}
    >
      <MaterialCommunityIcons name="cog" size={markSize} color="#0799b4" />
      <View style={styles.logoInner}>
        <MaterialCommunityIcons name="human-handsup" size={innerSize} color="#0799b4" />
      </View>
    </View>
  );
}
