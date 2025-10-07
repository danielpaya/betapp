// app/main/(tabs)/games.tsx
import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

export default function GamesScreen() {
  const { theme } = useTheme();
  const { profile } = useAuth();

  const displayName =
    [profile?.name, profile?.last_name].filter(Boolean).join(' ') || 'Invitado';

  const points = typeof profile?.points === 'number' ? profile.points : 0;
  const saldoFmt = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(points);

  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.background },
    container: { padding: 16, gap: 16 },
    cardHeader: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      // sombra
      shadowColor: '#000',
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
      // borde suave
      borderWidth: 1,
      borderColor: (theme.subtext ?? '#000') + '22',
    },
    logoCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.primary,
    },
    hey: { fontSize: 12, color: theme.subtext, fontWeight: '600' },
    saldoText: { fontSize: 12, color: theme.subtext },
    saldoMonto: {
      fontSize: 22,
      fontWeight: '800',
      color: theme.text,
      marginTop: 8,
    },
    sectionTitle: { color: theme.text, fontSize: 16, fontWeight: '700' },
    gameCard: {
      backgroundColor: theme.card,
      borderRadius: 16,
      padding: 16,
      gap: 6,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
      borderWidth: 1,
      borderColor: (theme.subtext ?? '#000') + '22',
    },
    gameTitle: { color: theme.text, fontSize: 15, fontWeight: '600' },
    gameDesc: { color: theme.subtext, fontSize: 13 },
  });

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container}>
        {/* Header con info del usuario y saldo */}
        <View style={styles.cardHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {profile?.avatar_url ? (
              <Image
                source={{ uri: profile.avatar_url }}
                style={{ width: 36, height: 36, borderRadius: 18 }}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.logoCircle}>
                <MaterialCommunityIcons
                  name="face-man-profile"
                  size={20}
                  color="white"
                />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.hey}>¡Hola, {displayName}!</Text>
              <Text style={styles.saldoText}>Saldo disponible</Text>
            </View>
          </View>

          <Text style={styles.saldoMonto}>{saldoFmt}</Text>
        </View>

        {/* Contenedor de juegos */}
        <View style={{ gap: 12 }}>
          <Text style={styles.sectionTitle}>Juegos</Text>

          {/* Tarjeta que abre el modal Coin Flip */}
          <TouchableOpacity
            style={styles.gameCard}
            activeOpacity={0.85}
            onPress={() => router.push('/main/(modals)/coin-flip')}
          >
            <Text style={styles.gameTitle}>Coin Flip (cara o sello)</Text>
            <Text style={styles.gameDesc}>
              Apuesta algo de tu dinero y duplica si ganas. Toca para jugar.
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
