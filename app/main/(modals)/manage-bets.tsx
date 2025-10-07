// app/main/(modals)/manage-bets.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import AntDesign from '@expo/vector-icons/AntDesign';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { supabase } from '../../../utils/supabase';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type Sport = 'FOOTBALL' | 'TENNIS' | 'BASKETBALL' | 'BOXING';
type BetStatus = 'OPEN' | 'CLOSED' | 'SETTLED' | 'CANCELLED';
type Outcome = 'A' | 'B' | 'DRAW';

type BetSide = 'A' | 'B' | 'DRAW';

type WagerRow = {
  id: string;
  user_id: string;
  selection: BetSide;
  amount: number;
  created_at: string;
  user_name: string | null;
  user_last_name: string | null;
  user_email: string | null;
  avatar_url: string | null;

  team_a: string;
  team_b: string;
};


type Row = {
  bet_id: string;
  sport: Sport;
  start_at: string;
  team_a: string;
  team_b: string;
  status: BetStatus;
  total_pool: number;
  total_a: number;
  total_b: number;
  total_draw: number;
};

const calcMult = (pool: number, sect: number) =>
  Number((1 + pool / Math.max(sect, 0.01)).toFixed(2));

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  const day = d.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hour = d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${hour}`;
};

export default function ManageBetsModal() {
  const { theme } = useTheme();
  const { profile } = useAuth();
  const router = useRouter();

  const isAdmin = profile?.role === 'ADMIN';

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  //---- LECTURA DE QUIENES APOSTARON ----//
  const [wagersVisible, setWagersVisible] = useState(false);
  const [wagersLoading, setWagersLoading] = useState(false);
  const [wagers, setWagers] = useState<WagerRow[]>([]);
  const [wagersBetId, setWagersBetId] = useState<string | null>(null);
  const [wagersTitle, setWagersTitle] = useState<string>(''); // "A vs B"
  const openWagers = useCallback(async (row: Row) => {
    setWagersVisible(true);
    setWagersBetId(row.bet_id);
    setWagersTitle(`${row.team_a} vs ${row.team_b}`);
    setWagers([]);
    setWagersLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_wagers_with_teams', { p_bet_id: row.bet_id });
      if (error) throw error;
      setWagers((data ?? []) as WagerRow[]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudieron cargar las apuestas.');
    } finally {
      setWagersLoading(false);
    }
  }, []);




  // resultado seleccionado por bet_id
  const [picked, setPicked] = useState<Record<string, Outcome | undefined>>({});

  const fetchOpen = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('v_bet_totals')
        .select('*')
        .eq('status', 'OPEN')
        .order('start_at', { ascending: true });
      if (error) throw error;
      setRows((data ?? []) as Row[]);
    } catch (e: any) {
      console.log('[manage-bets] fetch error', e);
      Alert.alert('Error', e?.message ?? 'No se pudieron cargar las apuestas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOpen();
  }, [fetchOpen]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchOpen();
    setRefreshing(false);
  }, [fetchOpen]);

  const settle = async (betId: string) => {
    if (!isAdmin) {
      Alert.alert('Permiso denegado', 'Solo administradores pueden concluir apuestas.');
      return;
    }
    const outcome = picked[betId];
    if (!outcome) {
      Alert.alert('Selecciona resultado', 'Elige A, Empate o B antes de concluir.');
      return;
    }
    try {
      const { error } = await supabase.rpc('settle_bet', {
        p_bet_id: betId,
        p_outcome: outcome,
      });
      if (error) throw error;
      Alert.alert('Apuesta concluida', 'Se liquidó y se acreditaron premios.');
      // Actualiza la lista (desaparece al pasar a SETTLED)
      await fetchOpen();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudo concluir la apuesta.');
    }
  };

  const header = useMemo(
    () => (
      <View style={{ padding: 16 }}>
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: '800' }}>Apuestas creadas</Text>
        <Text style={{ color: theme.subtext, marginTop: 4 }}>
          Apuestas con estado <Text style={{ fontWeight: '800' }}>OPEN</Text>. Selecciona el resultado y concluye.
        </Text>
      </View>
    ),
    [theme]
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    <ScrollView
              contentContainerStyle={{ paddingBottom: 24 }} // margen bajo para respirar
              showsVerticalScrollIndicator={false}
            >
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
          <AntDesign name="close" size={22} color={theme.text} />
        </Pressable>
        <Text style={{ color: theme.text, fontWeight: '800' }}>Gestionar apuestas</Text>
        <View style={{ width: 28 }} />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(r) => r.bet_id}
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
            progressBackgroundColor={theme.card}
          />
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        renderItem={({ item }) => {
          const multA = calcMult(Number(item.total_pool), Number(item.total_a));
          const multD = calcMult(Number(item.total_pool), Number(item.total_draw));
          const multB = calcMult(Number(item.total_pool), Number(item.total_b));
          const sel = picked[item.bet_id];

          return (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.divider }]}>
              <View style={{ marginBottom: 8 }}>
                <Text style={{ color: theme.subtext, fontSize: 12 }}>{item.sport}</Text>
                <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800', marginTop: 2 }}>
                  {item.team_a} vs {item.team_b}
                </Text>
                <Text style={{ color: theme.subtext, fontSize: 12, marginTop: 2 }}>{fmtDateTime(item.start_at)}</Text>
              </View>

              {/* Totales + multiplicadores */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <InfoPill label="Total"   value={`$${Number(item.total_pool).toLocaleString('es-CO')}`} theme={theme} />
                <InfoPill label="A"       value={`${multA.toFixed(2)}x`} theme={theme} />
                <InfoPill label="Empate"  value={`${multD.toFixed(2)}x`} theme={theme} />
                <InfoPill label="B"       value={`${multB.toFixed(2)}x`} theme={theme} />
              </View>

              {/* Selector de resultado */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <PickButton
                  title={item.team_a}
                  picked={sel === 'A'}
                  onPress={() => setPicked((p) => ({ ...p, [item.bet_id]: 'A' }))}
                  theme={theme}
                />
                <PickButton
                  title="Empate"
                  picked={sel === 'DRAW'}
                  onPress={() => setPicked((p) => ({ ...p, [item.bet_id]: 'DRAW' }))}
                  theme={theme}
                />
                <PickButton
                  title={item.team_b}
                  picked={sel === 'B'}
                  onPress={() => setPicked((p) => ({ ...p, [item.bet_id]: 'B' }))}
                  theme={theme}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <Pressable
                  onPress={() => settle(item.bet_id)}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Ionicons name="checkmark-done-outline" size={18} color="#fff" />
                  <Text style={{ color: '#fff', fontWeight: '800' }}>Concluir</Text>
                </Pressable>

                <Pressable
                  onPress={() => openWagers(item)}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1', opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Ionicons name="people-outline" size={18} color={theme.primaryDark} />
                  <Text style={{ color: theme.primaryDark, fontWeight: '800' }}>Apostadores</Text>
                </Pressable>

                <Pressable
                  onPress={fetchOpen}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1', opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Ionicons name="refresh-outline" size={18} color={theme.primaryDark} />
                  <Text style={{ color: theme.primaryDark, fontWeight: '800' }}>Actualizar</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
      />
    </View>
    </ScrollView>

    {/* ---------- Popup de apostadores ---------- */}
    {wagersVisible && (
      <View style={{
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'center', alignItems: 'center',
      }}>
        <View style={{
          width: '92%', maxHeight: '80%', borderRadius: 16, borderWidth: 1,
          borderColor: theme.divider, backgroundColor: theme.card, padding: 14,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
              Apostadores · {wagersTitle}
            </Text>
            <Pressable onPress={() => setWagersVisible(false)} style={{ padding: 6 }}>
              <AntDesign name="close" size={20} color={theme.text} />
            </Pressable>
          </View>

          <Text style={{ color: theme.subtext, marginBottom: 8 }}>
            {wagersLoading ? 'Cargando…' : `${wagers.length} registro(s)`}
          </Text>

          <ScrollView style={{ maxHeight: 400 }}>
            {wagers.map((w) => {
              const fullName = [w.user_name, w.user_last_name].filter(Boolean).join(' ')
                              || (w.user_email ?? '—');

              const teamName =
                w.selection === 'A' ? w.team_a :
                w.selection === 'B' ? w.team_b : 'Empate';

              return (
                <View key={w.id} style={{
                  borderWidth: 1, borderColor: theme.divider, borderRadius: 12,
                  padding: 10, marginBottom: 8,
                  backgroundColor: theme.isDark ? '#0f2231' : '#F8FAFC'
                }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ color: theme.text, fontWeight: '800' }}>{fullName}</Text>
                    <View style={{
                      paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
                      backgroundColor: theme.isDark ? theme.primaryDark : theme.primarySoft
                    }}>
                      <Text style={{ color: theme.text, fontWeight: '700' }}>{teamName}</Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: theme.subtext }}>
                      {new Date(w.created_at).toLocaleString('es-CO', {
                        hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit'
                      })}
                    </Text>
                    <Text style={{ color: theme.text, fontWeight: '800' }}>
                      ${Number(w.amount).toLocaleString('es-CO')}
                    </Text>
                  </View>
                </View>
              );
            })}

          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            <Pressable
              onPress={async () => wagersBetId && openWagers({
                bet_id: wagersBetId,
                // Valores dummy para cumplir firma; no se usan en recarga:
                sport: 'FOOTBALL', start_at: new Date().toISOString(),
                team_a: '', team_b: '', status: 'OPEN',
                total_pool: 0, total_a: 0, total_b: 0, total_draw: 0
              } as Row)}
              style={({ pressed }) => [
                styles.secondaryBtn,
                { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1', opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Ionicons name="refresh-outline" size={18} color={theme.primaryDark} />
              <Text style={{ color: theme.primaryDark, fontWeight: '800' }}>Actualizar lista</Text>
            </Pressable>

            <Pressable
              onPress={() => setWagersVisible(false)}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.primary, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={{ color: '#fff', fontWeight: '800' }}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    )}


    </SafeAreaView>
  );
}

/* ---------- Subcomponentes ---------- */

function InfoPill({ label, value, theme }: { label: string; value: string; theme: ReturnType<typeof useTheme>['theme'] }) {
  return (
    <View style={{
      paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999,
      backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1',
      borderWidth: 1, borderColor: theme.primarySoft
    }}>
      <Text style={{ color: theme.subtext, fontSize: 10 }}>{label}</Text>
      <Text style={{ color: theme.text, fontWeight: '800' }}>{value}</Text>
    </View>
  );
}

function PickButton({
  title, picked, onPress, theme,
}: {
  title: string;
  picked: boolean;
  onPress: () => void;
  theme: ReturnType<typeof useTheme>['theme'];
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.pickBtn,
        {
          backgroundColor: picked ? theme.primary : (theme.isDark ? '#0f2231' : '#F8FAFC'),
          borderColor: picked ? theme.primary : (theme.isDark ? '#1f2d46' : '#E2E8F0'),
          opacity: pressed ? 0.92 : 1,
        },
      ]}
    >
      <Text style={{ color: picked ? '#fff' : theme.text, fontWeight: '800' }}>{title}</Text>
    </Pressable>
  );
}

/* ---------- Styles ---------- */
const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  pickBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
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
