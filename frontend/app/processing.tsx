import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, Animated, Easing,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Star } from 'lucide-react-native';

const C = {
  appBg: '#12080A', cardBg: '#1F0F13',
  gold: '#D4AF37', goldLight: '#F3E5AB',
  maroon: '#800020', maroonDark: '#4A0413',
  textPrimary: '#F8EBD8', textSecondary: '#C2B29D',
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

const MESSAGES = [
  'Analyzing consultation data...',
  'Identifying primary concerns...',
  'Extracting key observations...',
  'Structuring advisory insights...',
  'Composing remedies section...',
  'Drafting timeline guidance...',
  'Preparing client report...',
  'Finalizing premium document...',
];

export default function ProcessingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [msgIdx, setMsgIdx] = useState(0);
  const [error, setError] = useState('');
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const msgAnim = useRef(new Animated.Value(0)).current;

  // Rotate animation
  useEffect(() => {
    Animated.loop(
      Animated.timing(rotateAnim, {
        toValue: 1,
        duration: 4000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  // Pulse animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Cycle messages
  useEffect(() => {
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(msgAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(msgAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]).start();
      setMsgIdx(i => (i + 1) % MESSAGES.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // Generate report on mount
  useEffect(() => {
    if (!id) return;
    msgAnim.setValue(1);

    const generate = async () => {
      try {
        const res = await fetch(`${API}/api/consultations/${id}/generate-report`, {
          method: 'POST',
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.detail || `HTTP ${res.status}`);
        }
        await res.json();
        router.replace({ pathname: '/report', params: { id } });
      } catch (e: any) {
        setError(e.message || 'Report generation failed. Please try again.');
      }
    };

    generate();
  }, [id]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView style={s.safe} testID="processing-screen">
      <View style={s.container}>
        {/* Decorative rings */}
        <Animated.View style={[s.outerRing, { transform: [{ rotate: spin }] }]}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
            <View
              key={i}
              style={[s.dot, { transform: [{ rotate: `${i * 45}deg` }, { translateY: -80 }] }]}
            />
          ))}
        </Animated.View>

        <Animated.View style={[s.innerRing, { transform: [{ rotate: spin }, { scaleX: -1 }] }]}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <View
              key={i}
              style={[s.dotSmall, { transform: [{ rotate: `${i * 60}deg` }, { translateY: -52 }] }]}
            />
          ))}
        </Animated.View>

        {/* Center Star */}
        <Animated.View style={[s.centerIcon, { transform: [{ scale: pulseAnim }] }]}>
          <Star size={40} color={C.gold} strokeWidth={1} fill={C.gold} />
        </Animated.View>

        {/* Text */}
        <View style={s.textContainer}>
          <Text style={s.title}>Generating Report</Text>
          <Text style={s.subtitle}>Astrologer Richa Pathak</Text>

          {error ? (
            <View style={s.errorBox} testID="error-message">
              <Text style={s.errorText}>{error}</Text>
            </View>
          ) : (
            <Animated.Text style={[s.statusMsg, { opacity: msgAnim }]} testID="status-message">
              {MESSAGES[msgIdx]}
            </Animated.Text>
          )}
        </View>

        {/* Progress Dots */}
        {!error && (
          <View style={s.dotsRow}>
            {MESSAGES.map((_, i) => (
              <View
                key={i}
                style={[s.progressDot, i === msgIdx && s.progressDotActive]}
              />
            ))}
          </View>
        )}

        <Text style={s.disclaimer}>
          This may take 30–60 seconds.{'\n'}Please keep the app open.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.appBg },
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  outerRing: { position: 'absolute', width: 200, height: 200, borderRadius: 100 },
  innerRing: { position: 'absolute', width: 130, height: 130, borderRadius: 65 },
  dot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: C.gold, opacity: 0.6, alignSelf: 'center', top: '50%', left: '50%', marginLeft: -4, marginTop: -4 },
  dotSmall: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5, backgroundColor: C.maroon, opacity: 0.8, alignSelf: 'center', top: '50%', left: '50%', marginLeft: -2.5, marginTop: -2.5 },
  centerIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: C.maroonDark, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', shadowColor: C.gold, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 20, elevation: 10 },
  textContainer: { marginTop: 120, alignItems: 'center', gap: 8 },
  title: { fontSize: 26, color: C.textPrimary, fontFamily: 'Georgia', fontWeight: '700' },
  subtitle: { fontSize: 14, color: C.gold, letterSpacing: 0.5 },
  statusMsg: { fontSize: 14, color: C.textSecondary, textAlign: 'center', marginTop: 12, lineHeight: 20 },
  errorBox: { backgroundColor: '#4A0413', borderRadius: 10, padding: 14, marginTop: 12, borderWidth: 1, borderColor: C.maroon, maxWidth: 280 },
  errorText: { color: '#F8EBD8', fontSize: 13, textAlign: 'center', lineHeight: 20 },
  dotsRow: { flexDirection: 'row', gap: 6, marginTop: 24 },
  progressDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cardBg, borderWidth: 1, borderColor: C.borderSubtle },
  progressDotActive: { backgroundColor: C.gold },
  disclaimer: { fontSize: 11, color: C.textSecondary, textAlign: 'center', marginTop: 32, lineHeight: 18, opacity: 0.7 },
});

const borderSubtle = 'rgba(212, 175, 55, 0.15)';
const borderStrong = 'rgba(212, 175, 55, 0.4)';
const cardBg = '#1F0F13';
// Inline ref fix for dot position
