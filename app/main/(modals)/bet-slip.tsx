// app/main/(modals)/bet-slip.tsx
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import AntDesign from '@expo/vector-icons/AntDesign';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { supabase } from '../../../utils/supabase';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type Seleccion = {
  eventoId: string;    // bet_id
  label: string;       // 'Empate' o nombre de equipo
  cuota: number;       // multiplicador mostrado en Home (informativo)
  desc: string;        // "A vs B · Empate"
  teamA: string;       // nombre equipo A (para mapear A/B/DRAW)
  teamB: string;       // nombre equipo B
};

function moneyMask(t: string) {
  const digits = t.replace(/[^\d]/g, '').slice(0, 12);
  if (!digits) return '';
  const n = parseInt(digits, 10);
  return n.toLocaleString('es-CO');
}
const moneyUnmask = (t: string) => Number(t.replace(/[^\d]/g, '') || 0);

export default function BetSlipModal() {
  const { theme } = useTheme();
  const { refreshProfile } = useAuth();
  const router = useRouter();

  // Recibe JSON con las selecciones desde Home
  const params = useLocalSearchParams<{ selecciones?: string }>();
  const selecciones: Seleccion[] = useMemo(() => {
    try {
      const arr = params?.selecciones ? JSON.parse(params.selecciones as string) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }, [params]);

  // monto por selección (index -> string con máscara)
  const [montos, setMontos] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(false);

  const totalApostado = useMemo(
    () =>
      Object.values(montos).reduce((acc, t) => acc + moneyUnmask(t), 0),
    [montos]
  );

  const setMonto = (idx: number, t: string) =>
    setMontos((m) => ({ ...m, [idx]: moneyMask(t) }));

  const selectionToEnum = (s: Seleccion): 'A' | 'B' | 'DRAW' => {
    if (s.label.toLowerCase() === 'empate') return 'DRAW';
    if (s.label === s.teamA) return 'A';
    if (s.label === s.teamB) return 'B';
    // fallback: intenta heurística por inclusión (no debería pasar si viene bien del Home)
    const L = s.label.toLowerCase();
    if (L && s.teamA.toLowerCase().includes(L)) return 'A';
    if (L && s.teamB.toLowerCase().includes(L)) return 'B';
    return 'DRAW';
  };

  const confirmar = async () => {
    // Validación
    const payload = selecciones
      .map((s, i) => ({ s, amount: moneyUnmask(montos[i] || '') }))
      .filter((x) => x.amount > 0);

    if (payload.length === 0) {
      Alert.alert('Ingresa montos', 'Asigna un monto a al menos una selección.');
      return;
    }

    setLoading(true);
    try {
      // Ejecuta cada apuesta en serie (simple y claro)
      for (const item of payload) {
        const { s, amount } = item;
        const sel = selectionToEnum(s);
        const { error } = await supabase.rpc('place_wager', {
          p_bet_id: s.eventoId,
          p_selection: sel,
          p_amount: amount,
        });
        if (error) throw error;
      }

      await refreshProfile();
      Alert.alert('¡Listo!', 'Tus apuestas se registraron correctamente.');
      router.back();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudo registrar la apuesta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <AntDesign name="close" size={22} color={theme.text} />
        </Pressable>
        <Text style={{ color: theme.text, fontWeight: '800' }}>Boleta</Text>
        <View style={{ width: 28 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          {selecciones.length === 0 ? (
            <Text style={{ color: theme.subtext }}>No hay selecciones.</Text>
          ) : (
            <>
              {selecciones.map((s, i) => (
                <View key={`${s.eventoId}-${s.label}`} style={[styles.card, { backgroundColor: theme.card, borderColor: theme.divider }]}>
                  <Text style={{ color: theme.subtext, fontSize: 12 }}>{s.teamA} vs {s.teamB}</Text>
                  <Text style={{ color: theme.text, fontWeight: '800', marginTop: 2 }}>{s.label}</Text>

                  <View style={{ marginTop: 10 }}>
                    <Text style={{ color: theme.text, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>Monto</Text>
                    <View style={[styles.inputRow, { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#0b1624' : '#fff' }]}>
                      <Text style={{ color: theme.subtext, fontWeight: '800' }}>$</Text>
                      <TextInput
                        value={montos[i] || ''}
                        onChangeText={(t) => setMonto(i, t)}
                        keyboardType="number-pad"
                        placeholder="0"
                        placeholderTextColor={theme.subtext}
                        style={{ flex: 1, color: theme.text, fontSize: 16, paddingVertical: 8 }}
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                    <Text style={{ color: theme.subtext }}>Cuota ref.</Text>
                    <Text style={{ color: theme.text, fontWeight: '800' }}>{s.cuota.toFixed(2)}x</Text>
                  </View>
                </View>
              ))}

              {/* Total */}
              <View style={[styles.totalCard, { backgroundColor: theme.card, borderColor: theme.divider }]}>
                <Text style={{ color: theme.subtext }}>Total a apostar</Text>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>
                  ${totalApostado.toLocaleString('es-CO')}
                </Text>
              </View>

              {/* Acciones */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  onPress={() => router.back()}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#1a2a3f' : '#F3F4F6', opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Ionicons name="close-outline" size={18} color={theme.text} />
                  <Text style={{ color: theme.text, fontWeight: '800' }}>Cancelar</Text>
                </Pressable>

                <Pressable
                  disabled={loading || totalApostado <= 0}
                  onPress={confirmar}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    {
                      backgroundColor: loading || totalApostado <= 0 ? theme.divider : theme.primary,
                      opacity: pressed ? 0.95 : 1,
                    },
                  ]}
                >
                  <Ionicons name="checkmark-circle-outline" size={18} color={loading || totalApostado <= 0 ? theme.subtext : '#fff'} />
                  <Text style={{ color: loading || totalApostado <= 0 ? theme.subtext : '#fff', fontWeight: '800' }}>
                    {loading ? 'Enviando…' : 'Confirmar apuesta'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  inputRow: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  totalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  primaryBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    borderWidth: 1,
  },
});
