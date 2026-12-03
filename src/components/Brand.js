import React from 'react';
import { View, Text } from 'react-native';
import styles from '../styles';
import BrandMark from './BrandMark';

export default function Brand({ compact, narrow }) {
  return (
    <View style={[styles.brandRow, compact && styles.brandRowCompact]}>
      <BrandMark compact={compact} narrow={narrow} />
      <View style={styles.brandTextWrap}>
        <View style={[styles.brandTitleRow, compact && styles.brandTitleRowCompact]}>
          <Text style={[styles.brandName, compact && styles.brandNameCompact]}>VIMTECH</Text>
          <Text style={[styles.brandSuffix, compact && styles.brandSuffixCompact]}>CALIBRATION LLP</Text>
        </View>
        <View style={styles.brandRule} />
        <Text style={[styles.tagline, compact && styles.taglineCompact, narrow && styles.taglineNarrow]}>
          LABORATORY MANAGEMENT SYSTEM
        </Text>
      </View>
    </View>
  );
}
