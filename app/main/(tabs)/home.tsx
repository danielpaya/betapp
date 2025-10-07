// app/main/(tabs)/home.tsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Image,
  RefreshControl,
  Alert,
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import { supabase } from '../../../utils/supabase';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';


/** ==================== TIPOS (DB) ==================== */
type Sport = 'FOOTBALL' | 'TENNIS' | 'BASKETBALL' | 'BOXING';
type BetStatus = 'OPEN' | 'CLOSED' | 'SETTLED' | 'CANCELLED';

type VBetTotals = {
  bet_id: string;
  sport: Sport;
  start_at: string; // timestamptz
  team_a: string;
  team_b: string;
  status: BetStatus;
  outcome: 'A' | 'B' | 'DRAW' | null;
  total_pool: number;   // numeric
  total_a: number;      // numeric
  total_draw: number;   // numeric
  total_b: number;      // numeric
};

/** ==================== TIPOS (UI/Boleta) ==================== */
type Cuota = { label: string; valor: number };
type EventoUI = {
  id: string;
  deporte: 'futbol' | 'tenis' | 'basket' | 'box';
  liga?: string;
  local: string;
  visitante: string;
  inicioISO: string;
  enVivo: boolean;
  cuotas: Cuota[];
};

type Seleccion = {
  eventoId: string;
  label: string;
  cuota: number;
  desc: string;
  teamA: string;   // NUEVO
  teamB: string;   // NUEVO
};

/** ==================== HELPERS ==================== */
const sportToUi = (s: Sport): EventoUI['deporte'] => {
  switch (s) {
    case 'FOOTBALL': return 'futbol';
    case 'TENNIS': return 'tenis';
    case 'BASKETBALL': return 'basket';
    case 'BOXING': return 'box';
    default: return 'futbol';
  }
};

const fmtHour = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

const calcMult = (pool: number, sect: number) =>
  Number((1 + pool / Math.max(sect, 0.01)).toFixed(2));

/** ==================== HOME ==================== */
export default function HomeScreen() {
  const { user, profile, refreshProfile} = useAuth();
  const { theme } = useTheme();
  const router = useRouter();

  useFocusEffect(
   React.useCallback(() => {
     refreshProfile().catch(() => {});
   }, [refreshProfile])
 );

  // nombre mostrado
  const displayName = useMemo(() => {
    if (profile?.name && profile?.last_name) return `${profile.name} ${profile.last_name}`;
    if (profile?.name) return profile.name;

    const md = (user?.user_metadata ?? {}) as any;
    if (md?.name && md?.last_name) return `${md.name} ${md.last_name}`;
    if (md?.name) return md.name;

    return user?.email ?? 'Usuario';
  }, [profile, user]);

  // saldo
  const saldo = Number(profile?.points ?? 0);
  const saldoFmt = useMemo(
    () =>
      new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
      }).format(saldo),
    [saldo]
  );

  /** ===== DATA desde Supabase ===== */
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [rows, setRows] = useState<VBetTotals[]>([]);

  const fetchBets = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('v_bet_totals')
        .select('*')
        .neq('status', 'CANCELLED')
        .order('start_at', { ascending: true });

      if (error) throw error;
      setRows((data ?? []) as VBetTotals[]);
    } catch (e: any) {
      console.log('[home] fetch bets error', e);
      Alert.alert('Error', e?.message ?? 'No se pudieron cargar las apuestas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBets();
  }, [fetchBets]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBets();
    setRefreshing(false);
  }, [fetchBets]);

  /** ===== MAP A UI ===== */
  const proximos: EventoUI[] = useMemo(() => {
    const now = Date.now();
    return rows
      .filter(r => r.status === 'OPEN')
      .map(r => {
        const multA   = calcMult(Number(r.total_pool), Number(r.total_a));
        const multEmp = calcMult(Number(r.total_pool), Number(r.total_draw));
        const multB   = calcMult(Number(r.total_pool), Number(r.total_b));
        return {
          id: r.bet_id,
          deporte: sportToUi(r.sport),
          liga: undefined, // si luego agregas ligas a bets, úsala aquí
          local: r.team_a,
          visitante: r.team_b,
          inicioISO: r.start_at,
          enVivo: new Date(r.start_at).getTime() <= now && r.status === 'OPEN',
          // Mostrar 2 o 3 botones según deporte; por ahora siempre A/Empate/B
          cuotas: [
            { label: r.team_a, valor: multA },
            { label: 'Empate', valor: multEmp },
            { label: r.team_b, valor: multB },
          ],
        } as EventoUI;
      });
  }, [rows]);

  /** ===== Boleta local (igual que tenías) ===== */
  const [selecciones, setSelecciones] = useState<Seleccion[]>([]);
  const totalCuotas = useMemo(
    () => selecciones.reduce((acc, s) => acc * s.cuota, 1),
    [selecciones]
  );

  const agregar = (e: EventoUI, c: Cuota) => {
    const desc = `${e.local} vs ${e.visitante} · ${c.label}`;
    const key = `${e.id}-${c.label}`;
    if (selecciones.some(s => `${s.eventoId}-${s.label}` === key)) return;
    setSelecciones(prev => [...prev, { eventoId: e.id, label: c.label, cuota: c.valor, desc, teamA: e.local, teamB: e.visitante, }]);
  };

  const quitar = (idx: number) => setSelecciones(prev => prev.filter((_, i) => i !== idx));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 140 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
              colors={[theme.primary]}
              progressBackgroundColor={theme.card}
            />
          }
        >
          {/* ===== HEADER (Saludo + saldo) ===== */}
          <View style={[styles.cardHeader, { backgroundColor: theme.card, borderColor: theme.divider }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {profile?.avatar_url ? (
                <Image
                  source={{ uri: profile.avatar_url }}
                  style={{ width: 36, height: 36, borderRadius: 18 }}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.logoCircle, { backgroundColor: theme.primary }]}>
                  <MaterialCommunityIcons name="face-man-profile" size={20} color={theme.isDark ? '#111' : 'white'} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.hey, { color: theme.subtext }]}>¡Hola, {displayName}!</Text>
                <Text style={[styles.saldoText, { color: theme.subtext }]}>Saldo disponible</Text>
              </View>
            </View>

            <Text style={[styles.saldoMonto, { color: theme.text }]}>{saldoFmt}</Text>
          </View>

          {/* ===== BANNER ===== */}
          <Pressable style={[styles.banner, { backgroundColor: theme.primaryDark }]} onPress={() => {}}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <MaterialCommunityIcons name="ticket-percent" size={22} color="white" />
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>Bono de bienvenida</Text>
                <Text style={styles.bannerSub}>Duplica tu primer depósito hasta $200.000</Text>
              </View>
            </View>
            <AntDesign name="right" size={16} color="white" />
          </Pressable>

          {/* ===== CHIPS DEPORTES ===== */}
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={[
              { slug: 'futbol', icon: <Ionicons name="football-outline" size={16} color={theme.primaryDark} />, label: 'Fútbol' },
              { slug: 'tenis',  icon: <Ionicons name="tennisball-outline" size={16} color={theme.primaryDark} />, label: 'Tenis' },
              { slug: 'basket', icon: <Ionicons name="basketball-outline" size={16} color={theme.primaryDark} />, label: 'Basket' },
              { slug: 'top',    icon: <Ionicons name="flame-outline" size={16} color={theme.primaryDark} />, label: 'Top' },
            ]}
            keyExtractor={(i) => i.slug}
            contentContainerStyle={{ gap: 10, paddingVertical: 12 }}
            renderItem={({ item }) => (
              <Pressable style={[styles.chip, { borderColor: theme.primarySoft, backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1' }]} onPress={() => {}}>
                {item.icon}
                <Text style={[styles.chipText, { color: theme.primaryDark }]}>{item.label}</Text>
              </Pressable>
            )}
          />

          {/* ===== PRÓXIMOS (desde DB) ===== */}
          <SectionTitle themeText={theme.text} themePrimary={theme.primary} title="Próximos" onVerTodo={() => {}} />
          <View style={{ gap: 12 }}>
            {proximos.length === 0 && !loading && (
              <Text style={{ color: theme.subtext }}>No hay eventos disponibles por ahora.</Text>
            )}
            {proximos.map((e) => (
              <CardEventoLine
                key={e.id}
                theme={theme}
                evento={e}
                onOpen={() => {}}
                onPick={(c) => agregar(e, c)}
              />
            ))}
          </View>
        </ScrollView>

        {/* ===== MINI BOLETA ===== */}
        {selecciones.length > 0 && (
          <MiniBetSlip
            theme={theme}
            selecciones={selecciones}
            totalCuotas={totalCuotas}
            onQuitar={quitar}
            onAbrir={() => {
              router.push({
                pathname: '/main/(modals)/bet-slip',
                params: { selecciones: JSON.stringify(selecciones) },
              });
            }}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** ==================== SUBCOMPONENTES ==================== */
function SectionTitle({ title, onVerTodo, themeText, themePrimary }: { title: string; onVerTodo: () => void; themeText: string; themePrimary: string; }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: themeText }]}>{title}</Text>
      <Pressable onPress={onVerTodo}>
        <Text style={[styles.verTodo, { color: themePrimary }]}>Ver todo</Text>
      </Pressable>
    </View>
  );
}

function CardEventoLine({
  evento,
  onOpen,
  onPick,
  theme,
}: {
  evento: EventoUI;
  onOpen: () => void;
  onPick: (c: Cuota) => void;
  theme: ReturnType<typeof useTheme>['theme'];
}) {
  return (
    <View style={[
      styles.cardEventoLine,
      { backgroundColor: theme.card, borderColor: theme.divider }
    ]}>
      <View style={{ flex: 1 }}>
        {evento.liga ? (
          <Text style={[styles.liga, { color: theme.subtext }]}>{evento.liga}</Text>
        ) : null}
        <Text style={[styles.vsTextLine, { color: theme.text }]}>
          {evento.local} vs {evento.visitante}
        </Text>
        <Text style={[styles.hora, { color: theme.subtext }]}>{fmtHour(evento.inicioISO)}</Text>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {evento.cuotas.slice(0, 3).map((c) => (
          <Pressable
            key={c.label}
            style={[
              styles.oddBtnSmall,
              { backgroundColor: theme.isDark ? '#0f2231' : '#F8FAFC', borderColor: theme.isDark ? '#1f2d46' : '#E2E8F0' }
            ]}
            onPress={() => onPick(c)}
          >
            <Text style={[styles.oddValue, { color: theme.text }]}>{c.valor.toFixed(2)}</Text>
            <Text style={[styles.oddSmallLabel, { color: theme.subtext }]}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onOpen} style={{ paddingLeft: 8 }}>
        <AntDesign name="right" size={16} color={theme.subtext} />
      </Pressable>
    </View>
  );
}

function MiniBetSlip({
  selecciones,
  totalCuotas,
  onQuitar,
  onAbrir,
  theme,
}: {
  selecciones: Seleccion[];
  totalCuotas: number;
  onQuitar: (idx: number) => void;
  onAbrir: () => void;
  theme: ReturnType<typeof useTheme>['theme'];
}) {
  return (
    <View style={[
      styles.betslip,
      { backgroundColor: theme.primary, shadowColor: '#000' }
    ]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="receipt-outline" size={18} color="white" />
        <Text style={styles.betslipTitle}>Boleta</Text>
        <View style={[styles.badge, { backgroundColor: theme.accent }]}>
          <Text style={styles.badgeText}>{selecciones.length}</Text>
        </View>
      </View>

      <View style={{ marginTop: 8, gap: 6 }}>
        {selecciones.map((s, i) => (
          <View key={`${s.eventoId}-${s.label}`} style={styles.pickRow}>
            <Text style={styles.pickText} numberOfLines={1}>{s.desc}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={styles.pickOdd}>{s.cuota.toFixed(2)}</Text>
              <Pressable onPress={() => onQuitar(i)}>
                <AntDesign name="close" size={16} color="#fff" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalText}>Cuota total</Text>
        <Text style={styles.totalValue}>{totalCuotas.toFixed(2)}</Text>
      </View>

      <Pressable style={[styles.betslipBtn, { backgroundColor: theme.accent }]} onPress={onAbrir}>
        <Text style={styles.betslipBtnText}>Abrir boleta</Text>
      </Pressable>
    </View>
  );
}

/** ==================== STYLES ==================== */
const styles = StyleSheet.create({
  cardHeader: {
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    marginBottom: 12,
    borderWidth: 1,
  },
  logoCircle: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
  hey: { fontSize: 12, fontWeight: '600' },
  saldoText: { fontSize: 12 },
  saldoMonto: { fontSize: 22, fontWeight: '800' },

  banner: {
    borderRadius: 14,
    padding: 14,
    marginVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bannerTitle: { color: 'white', fontWeight: '800' },
  bannerSub: { color: '#D1FAE5', fontSize: 12 },

  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 999,
  },
  chipText: { fontWeight: '700' },

  sectionRow: {
    marginTop: 8, marginBottom: 4,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  verTodo: { fontWeight: '700' },

  cardEventoLine: {
    borderRadius: 14, padding: 14,
    borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  liga: { fontSize: 12 },
  vsTextLine: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  hora: { fontSize: 12, marginTop: 2 },
  oddValue: { fontSize: 16, fontWeight: '800' },
  oddSmallLabel: { fontSize: 10 },

  oddBtnSmall: {
    minWidth: 70,
    borderWidth: 1,
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 8,
    alignItems: 'center',
  },

  betslip: {
    position: 'absolute',
    left: 16, right: 16, bottom: 80,
    borderRadius: 16,
    padding: 14,
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  betslipTitle: { color: 'white', fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  badgeText: { color: '#111', fontWeight: '800', fontSize: 12 },
  pickRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pickText: { color: 'white', flex: 1, marginRight: 8 },
  pickOdd: { color: 'white', fontWeight: '800' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  totalText: { color: '#E2E8F0' },
  totalValue: { color: 'white', fontWeight: '800' },
  betslipBtn: {
    marginTop: 12,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  betslipBtnText: { fontWeight: '800', color: '#111827' },
});
