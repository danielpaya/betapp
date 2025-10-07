// components/BellHistoryRow.tsx
import React, { useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import LottieView from 'lottie-react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
  onPress: () => void;
};

export default function BellHistoryRow({ onPress }: Props) {
  const { theme } = useTheme();
  const animRef = useRef<LottieView>(null);

  const handlePress = () => {
    // Reproduce desde el inicio hasta el final (ajusta frames si quieres solo un segmento)
    animRef.current?.reset();
    animRef.current?.play();
    onPress();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.divider,
        backgroundColor: theme.card,
        opacity: pressed ? 0.95 : 1,
      })}
    >
      <View
        style={{
          width: 36, height: 36, borderRadius: 18,
          alignItems: 'center', justifyContent: 'center',
          borderWidth: 1, borderColor: theme.primarySoft,
          backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1',
          marginRight: 10,
        }}
      >
        <LottieView
          ref={animRef}
          source={require('../assets/lottie/bell.json')}
          autoPlay={false}
          loop={false}
          style={{ width: 28, height: 28 }}
        />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontWeight: '800' }}>Historial de apuestas</Text>
        <Text style={{ color: theme.subtext }}>Revisa tus tickets y estados</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
    </Pressable>
  );
}
