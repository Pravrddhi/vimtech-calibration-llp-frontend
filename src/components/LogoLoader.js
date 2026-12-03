import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import BrandMark from './BrandMark';

export default function LogoLoader({ visible, message = 'Please wait...' }) {
  const rotation = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      setReduceMotion(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } else {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => active && setReduceMotion(enabled))
        .catch((error) => {
          if (active) console.warn('Unable to read reduced-motion preference.', error);
        });
    }

    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      setReduceMotion,
    );

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!visible || reduceMotion) {
      rotation.stopAnimation();
      rotation.setValue(0);
      return undefined;
    }

    const animation = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: 1250,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [visible, reduceMotion, rotation]);

  if (!visible) return null;

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={loaderStyles.overlay}
    >
      <View style={loaderStyles.content}>
        <View style={loaderStyles.logoWrap}>
          <Animated.View
            style={[
              loaderStyles.ring,
              !reduceMotion && { transform: [{ rotate: spin }] },
            ]}
          />
          <View style={loaderStyles.mark}>
            <BrandMark size={70} />
          </View>
        </View>
        <Text style={loaderStyles.message}>{message}</Text>
      </View>
    </View>
  );
}

const loaderStyles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10000,
    elevation: 10000,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(248, 253, 255, 0.94)',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  logoWrap: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 3,
    borderColor: 'rgba(7, 133, 165, 0.18)',
    borderTopColor: '#0785a5',
    borderRightColor: '#28a4b6',
    borderRadius: 66,
  },
  mark: {
    width: 106,
    height: 106,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 53,
    backgroundColor: '#fff',
  },
  message: {
    marginTop: 20,
    color: '#075b78',
    fontFamily: 'Montserrat',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});
