// app/main/(modals)/create-bet.tsx
import React, { useMemo, useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { supabase } from '../../../utils/supabase';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type Sport = 'FOOTBALL' | 'TENNIS' | 'BASKETBALL' | 'BOXING';

// === Máscaras ===
// 20250927 -> 2025-09-27
function maskYMD(input: string) {
  const digits = input.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits; // "2025"
  if (digits.length <= 6) return `${digits.slice(0,4)}-${digits.slice(4)}`; // "2025-09"
  return `${digits.slice(0,4)}-${digits.slice(4,6)}-${digits.slice(6)}`;    // "2025-09-27"
}

// 440 -> 04:40 , 1545 -> 15:45
function maskHM(input: string) {
  const digits = input.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0,2)}:${digits.slice(2)}`;
}

const sports: { key: Sport; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'FOOTBALL',   label: 'Fútbol',     icon: 'football-outline' },
  { key: 'TENNIS',     label: 'Tenis',      icon: 'tennisball-outline' },
  { key: 'BASKETBALL', label: 'Basketball', icon: 'basketball-outline' },
  { key: 'BOXING',     label: 'Box',        icon: 'fitness-outline' }, // no hay boxing en Ionicons
];

function combineToISOString(d: string, t: string) {
  // d = YYYY-MM-DD, t = HH:MM (24h)
  const okD = /^\d{4}-\d{2}-\d{2}$/.test(d);
  const okT = /^\d{2}:\d{2}$/.test(t);
  if (!okD || !okT) return null;
  const [yyyy, mm, dd] = d.split('-').map(Number);
  const [HH, MM] = t.split(':').map(Number);
  const dt = new Date(yyyy, mm - 1, dd, HH, MM, 0, 0);
  if (isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

// ------ BOTONES CHAT ------//

function ActionButton({
  title,
  onPress,
  variant = 'primary', // 'primary' | 'secondary'
  disabled = false,
  leftIcon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  leftIcon?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      android_ripple={{ color: theme.isDark ? '#1f2d46' : '#D1D5DB', borderless: false }}
      style={({ pressed }) => [
        {
          flex: 1,
          borderRadius: 14,
          paddingVertical: 12,
          paddingHorizontal: 14,
          flexDirection: 'row',
          gap: 8,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: isPrimary ? 0.12 : 0.06,
          shadowRadius: isPrimary ? 10 : 6,
          shadowOffset: { width: 0, height: isPrimary ? 8 : 4 },
          elevation: isPrimary ? 4 : 1,
          opacity: pressed ? 0.9 : 1,
        },
        isPrimary
          ? {
              backgroundColor: disabled ? theme.divider : theme.primary,
            }
          : {
              backgroundColor: theme.isDark ? '#1a2a3f' : '#F3F4F6',
              borderWidth: 1,
              borderColor: theme.isDark ? '#263750' : '#E5E7EB',
            },
      ]}
    >
      {leftIcon}
      <Text
        style={{
          color: isPrimary ? (disabled ? theme.subtext : '#fff') : theme.text,
          fontWeight: '800',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}


// ------ FIN ------//

export default function CreateBetModal() {
  const { theme } = useTheme();
  const { profile } = useAuth();
  const router = useRouter();

  const isAdmin = profile?.role === 'ADMIN';

  const [sport, setSport] = useState<Sport>('FOOTBALL');
  const [date, setDate]   = useState(''); // YYYY-MM-DD
  const [time, setTime]   = useState(''); // HH:MM 24h
  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [loading, setLoading] = useState(false);

  const dateRef  = useRef<TextInput>(null);
  const timeRef  = useRef<TextInput>(null);
  const teamARef = useRef<TextInput>(null);
  const teamBRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);


  const canCreate = useMemo(() => {
    return Boolean(sport && date && time && teamA.trim() && teamB.trim());
  }, [sport, date, time, teamA, teamB]);

  const onCreate = async () => {
    if (!isAdmin) {
      Alert.alert('Permiso denegado', 'Solo administradores pueden crear apuestas.');
      return;
    }
    const iso = combineToISOString(date, time);
    if (!iso) {
      Alert.alert('Fecha/Hora inválida', 'Usa fecha YYYY-MM-DD y hora HH:MM (24h).');
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.rpc('create_bet', {
        p_sport: sport,
        p_start_at: iso,
        p_team_a: teamA.trim(),
        p_team_b: teamB.trim(),
      });
      if (error) throw error;

      Alert.alert('Apuesta creada', 'El evento fue publicado correctamente.');
      // Volvemos y que Home refresque (si usas focus re-fetch, se verá de inmediato)
      router.back();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudo crear la apuesta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 16 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        >
        {/* Header */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.divider }]}>
          <Text style={[styles.title, { color: theme.text }]}>Crear apuesta</Text>
          <Text style={{ color: theme.subtext, marginTop: 4 }}>
            Completa los campos para publicar un evento deportivo.
          </Text>

          {!isAdmin && (
            <View style={[styles.warn, { backgroundColor: theme.isDark ? '#3a1b1b' : '#fde2e2', borderColor: theme.danger }]}>
              <Ionicons name="alert-circle-outline" size={18} color={theme.danger} />
              <Text style={{ color: theme.danger, fontWeight: '700' }}> Solo administradores pueden crear apuestas.</Text>
            </View>
          )}

          {/* Sport selector */}
          <Text style={[styles.label, { color: theme.text }]}>Deporte</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {sports.map(s => {
              const selected = sport === s.key;
              return (
                <Pressable
                  key={s.key}
                  onPress={() => setSport(s.key)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: selected ? theme.primary : (theme.isDark ? '#0f2231' : '#EEF7F1'),
                      borderColor: selected ? theme.primary : theme.primarySoft,
                    },
                  ]}
                >
                  <Ionicons name={s.icon} size={16} color={selected ? '#fff' : theme.primaryDark} />
                  <Text style={{ color: selected ? '#fff' : theme.primaryDark, fontWeight: '800' }}>{s.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {/* Fecha y Hora */}
          <Text style={[styles.label, { color: theme.text }]}>Fecha (YYYY-MM-DD)</Text>
            <TextInput
            ref={dateRef}
            value={date}
            onChangeText={(t) => setDate(maskYMD(t))}
            placeholder="2025-09-27"
            placeholderTextColor={theme.subtext}
            style={[
                styles.input,
                { borderColor: theme.primarySoft, color: theme.text, backgroundColor: theme.isDark ? '#0b1624' : '#fff' },
            ]}
            keyboardType="number-pad"
            maxLength={10}
            returnKeyType="next"
            onSubmitEditing={() => timeRef.current?.focus()}
            />

          <Text style={[styles.label, { color: theme.text }]}>Hora (HH:MM)</Text>
            <TextInput
            ref={timeRef}
            value={time}
            onChangeText={(t) => setTime(maskHM(t))}
            placeholder="04:40"
            placeholderTextColor={theme.subtext}
            style={[
                styles.input,
                { borderColor: theme.primarySoft, color: theme.text, backgroundColor: theme.isDark ? '#0b1624' : '#fff' },
            ]}
            keyboardType="number-pad"
            maxLength={5}
            returnKeyType="next"
            onSubmitEditing={() => teamARef.current?.focus()}
            />


          {/* Equipos */}
          <Text style={[styles.label, { color: theme.text }]}>Equipo A</Text>
            <TextInput
            ref={teamARef}
            value={teamA}
            onChangeText={setTeamA}
            placeholder="Local"
            placeholderTextColor={theme.subtext}
            style={[
                styles.input,
                { borderColor: theme.primarySoft, color: theme.text, backgroundColor: theme.isDark ? '#0b1624' : '#fff' },
            ]}
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => teamBRef.current?.focus()}
            />


          <Text style={[styles.label, { color: theme.text }]}>Equipo B</Text>
            <TextInput
            ref={teamBRef}
            value={teamB}
            onChangeText={setTeamB}
            placeholder="Visitante"
            placeholderTextColor={theme.subtext}
            style={[
                styles.input,
                { borderColor: theme.primarySoft, color: theme.text, backgroundColor: theme.isDark ? '#0b1624' : '#fff' },
            ]}
            autoCapitalize="words"
            returnKeyType="done"
            onFocus={() => {
                // desplaza para que no lo tape el teclado
                setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
            }}
            />

        </View>

        {/* Actions */}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <ActionButton
            variant="secondary"
            title="Cancelar"
            onPress={() => router.back()}
            leftIcon={<Ionicons name="close-outline" size={18} color={theme.text} />}
        />

        <ActionButton
            title={loading ? 'Creando…' : 'Crear'}
            onPress={onCreate}
            disabled={!canCreate || !isAdmin || loading}
            leftIcon={<Ionicons name="checkmark-circle-outline" size={18} color={(!canCreate || !isAdmin || loading) ? theme.subtext : '#fff'} />}
        />
        </View>

      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  title: { fontSize: 18, fontWeight: '800' },
  label: { marginTop: 12, marginBottom: 6, fontWeight: '700', fontSize: 13 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  warn: {
    marginTop: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnText: { fontWeight: '800' },
});
