// app/main/home.tsx
import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../../contexts/AuthContext'; // ajusta la ruta si fuera necesario

/* ==================== PALETA ==================== */
const colors = {
  bg: '#F3F4F6',
  card: '#FFFFFF',
  primary: '#437057',
  primaryDark: '#2F5249',
  primarySoft: '#97B067',
  text: '#0F172A',
  subtext: '#6B7280',
  divider: '#E5E7EB',
  accent: '#F59E0B',
  danger: '#DC2626',
};

/* ==================== TIPOS ==================== */
type Cuota = { label: string; valor: number };
type Evento = {
  id: string;
  deporte: 'futbol' | 'tenis' | 'basket';
  liga: string;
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
};

/* ==================== DATA MOCK ==================== */
const MOCK_VIVO: Evento[] = [
  {
    id: 'live-1',
    deporte: 'futbol',
    liga: 'Liga Colombiana',
    local: 'Cúcuta',
    visitante: 'Bucaramanga',
    inicioISO: new Date().toISOString(),
    enVivo: true,
    cuotas: [
      { label: 'Local', valor: 1.85 },
      { label: 'Empate', valor: 3.2 },
      { label: 'Visita', valor: 4.1 },
    ],
  },
  {
    id: 'live-2',
    deporte: 'basket',
    liga: 'NBA',
    local: 'Heat',
    visitante: 'Magic',
    inicioISO: new Date().toISOString(),
    enVivo: true,
    cuotas: [
      { label: 'Heat', valor: 1.70 },
      { label: 'Magic', valor: 2.20 },
    ],
  },
];

const MOCK_PROXIMOS: Evento[] = [
  {
    id: 'nxt-1',
    deporte: 'futbol',
    liga: 'Premier League',
    local: 'Arsenal',
    visitante: 'Chelsea',
    inicioISO: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    enVivo: false,
    cuotas: [
      { label: 'Arsenal', valor: 1.9 },
      { label: 'Empate', valor: 3.4 },
      { label: 'Chelsea', valor: 3.8 },
    ],
  },
  {
    id: 'nxt-2',
    deporte: 'tenis',
    liga: 'ATP 500',
    local: 'Alcaraz',
    visitante: 'Sinner',
    inicioISO: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    enVivo: false,
    cuotas: [
      { label: 'Alcaraz', valor: 1.65 },
      { label: 'Sinner', valor: 2.35 },
    ],
  },
];

/* ==================== HOME ==================== */
export default function HomeScreen() {
  const { user, profile } = useAuth();

  // Nombre mostrado: name + last_name si existen; si no, intenta metadata; si no, email
  const displayName = useMemo(() => {
    if (profile?.name && profile?.last_name) {
      return `${profile.name} ${profile.last_name}`;
    }
    if (profile?.name) return profile.name;

    const md = (user?.user_metadata ?? {}) as any;
    if (md?.name && md?.last_name) return `${md.name} ${md.last_name}`;
    if (md?.name) return md.name;

    return user?.email ?? 'Usuario';
  }, [profile, user]);

  // Saldo real desde DB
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

  // Boleta local
  const [selecciones, setSelecciones] = useState<Seleccion[]>([]);
  const totalCuotas = useMemo(
    () => selecciones.reduce((acc, s) => acc * s.cuota, 1),
    [selecciones]
  );

  const agregar = (e: Evento, c: Cuota) => {
    const desc = `${e.local} vs ${e.visitante} · ${c.label}`;
    const key = `${e.id}-${c.label}`;
    if (selecciones.some(s => `${s.eventoId}-${s.label}` === key)) return;
    setSelecciones(prev => [...prev, { eventoId: e.id, label: c.label, cuota: c.valor, desc }]);
  };

  const quitar = (idx: number) => setSelecciones(prev => prev.filter((_, i) => i !== idx));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 140 }}>
          {/* ===== HEADER (Saludo + saldo) ===== */}
          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.logoCircle}>
                <AntDesign name="isv" size={20} color={colors.card} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.hey}>¡Hola, {displayName}!</Text>
                <Text style={styles.saldoText}>Saldo disponible</Text>
              </View>
            </View>

            <Text style={styles.saldoMonto}>{saldoFmt}</Text>
          </View>

          {/* ===== BANNER ===== */}
          <Pressable style={styles.banner} onPress={() => console.log('Promo')}>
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
              { slug: 'futbol', icon: <Ionicons name="football-outline" size={16} color={colors.primaryDark} />, label: 'Fútbol' },
              { slug: 'tenis',  icon: <Ionicons name="tennisball-outline" size={16} color={colors.primaryDark} />, label: 'Tenis' },
              { slug: 'basket', icon: <Ionicons name="basketball-outline" size={16} color={colors.primaryDark} />, label: 'Basket' },
              { slug: 'top',    icon: <Ionicons name="flame-outline" size={16} color={colors.primaryDark} />, label: 'Top' },
            ]}
            keyExtractor={(i) => i.slug}
            contentContainerStyle={{ gap: 10, paddingVertical: 12 }}
            renderItem={({ item }) => (
              <Pressable style={styles.chip} onPress={() => console.log('Deporte:', item.slug)}>
                {item.icon}
                <Text style={styles.chipText}>{item.label}</Text>
              </Pressable>
            )}
          />

          {/* ===== EN VIVO ===== */}
          <SectionTitle title="En vivo ahora" onVerTodo={() => console.log('En vivo - ver todo')} />
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={MOCK_VIVO}
            keyExtractor={(e) => e.id}
            contentContainerStyle={{ gap: 12, paddingVertical: 8 }}
            renderItem={({ item }) => (
              <CardEvento evento={item} onOpen={() => console.log('Open', item.id)} onPick={(c) => agregar(item, c)} />
            )}
          />

          {/* ===== PRÓXIMOS ===== */}
          <SectionTitle title="Próximos destacados" onVerTodo={() => console.log('Próximos - ver todo')} />
          <View style={{ gap: 12 }}>
            {MOCK_PROXIMOS.map((e) => (
              <CardEventoLine key={e.id} evento={e} onOpen={() => console.log('Open', e.id)} onPick={(c) => agregar(e, c)} />
            ))}
          </View>
        </ScrollView>

        {/* ===== MINI BOLETA ===== */}
        {selecciones.length > 0 && (
          <MiniBetSlip
            selecciones={selecciones}
            totalCuotas={totalCuotas}
            onQuitar={quitar}
            onAbrir={() => console.log('Abrir boleta')}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ==================== SUBCOMPONENTES ==================== */
function SectionTitle({ title, onVerTodo }: { title: string; onVerTodo: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable onPress={onVerTodo}>
        <Text style={styles.verTodo}>Ver todo</Text>
      </Pressable>
    </View>
  );
}

function CardEvento({
  evento,
  onOpen,
  onPick,
}: {
  evento: Evento;
  onOpen: () => void;
  onPick: (c: Cuota) => void;
}) {
  return (
    <Pressable style={styles.cardEvento} onPress={onOpen}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <Text style={styles.liga}>{evento.liga}</Text>
        {evento.enVivo && (
          <View style={styles.livePill}>
            <View style={styles.dotLive} />
            <Text style={styles.liveText}>EN VIVO</Text>
          </View>
        )}
      </View>

      <Text style={styles.vsText}>{evento.local} vs {evento.visitante}</Text>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {evento.cuotas.map((c) => (
          <Pressable key={c.label} style={styles.oddBtn} onPress={() => onPick(c)}>
            <Text style={styles.oddLabel}>{c.label}</Text>
            <Text style={styles.oddValue}>{c.valor.toFixed(2)}</Text>
          </Pressable>
        ))}
      </View>
    </Pressable>
  );
}

function CardEventoLine({
  evento,
  onOpen,
  onPick,
}: {
  evento: Evento;
  onOpen: () => void;
  onPick: (c: Cuota) => void;
}) {
  return (
    <View style={styles.cardEventoLine}>
      <View style={{ flex: 1 }}>
        <Text style={styles.liga}>{evento.liga}</Text>
        <Text style={styles.vsTextLine}>{evento.local} vs {evento.visitante}</Text>
        <Text style={styles.hora}>
          {new Date(evento.inicioISO).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {evento.cuotas.slice(0, 3).map((c) => (
          <Pressable key={c.label} style={styles.oddBtnSmall} onPress={() => onPick(c)}>
            <Text style={styles.oddValue}>{c.valor.toFixed(2)}</Text>
            <Text style={styles.oddSmallLabel}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onOpen} style={{ paddingLeft: 8 }}>
        <AntDesign name="right" size={16} color={colors.subtext} />
      </Pressable>
    </View>
  );
}

function MiniBetSlip({
  selecciones,
  totalCuotas,
  onQuitar,
  onAbrir,
}: {
  selecciones: Seleccion[];
  totalCuotas: number;
  onQuitar: (idx: number) => void;
  onAbrir: () => void;
}) {
  return (
    <View style={styles.betslip}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="receipt-outline" size={18} color="white" />
        <Text style={styles.betslipTitle}>Boleta</Text>
        <View style={styles.badge}>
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
                <AntDesign name="closecircleo" size={16} color="#fff" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalText}>Cuota total</Text>
        <Text style={styles.totalValue}>{totalCuotas.toFixed(2)}</Text>
      </View>

      <Pressable style={styles.betslipBtn} onPress={onAbrir}>
        <Text style={styles.betslipBtnText}>Abrir boleta</Text>
      </Pressable>
    </View>
  );
}

/* ==================== STYLES ==================== */
const styles = StyleSheet.create({
  cardHeader: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
    marginBottom: 12,
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  logoCircle: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  hey: { fontSize: 12, color: colors.subtext, fontWeight: '600' },
  saldoText: { fontSize: 12, color: colors.subtext },
  saldoMonto: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 8 },

  banner: {
    backgroundColor: colors.primaryDark,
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
    backgroundColor: '#EEF7F1',
    borderWidth: 1, borderColor: colors.primarySoft,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 999,
  },
  chipText: { color: colors.primaryDark, fontWeight: '700' },

  sectionRow: {
    marginTop: 8, marginBottom: 4,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  verTodo: { color: colors.primary, fontWeight: '700' },

  cardEvento: {
    width: 280,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  liga: { fontSize: 12, color: colors.subtext },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#FEE2E2',
    borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2,
    marginLeft: 8,
  },
  dotLive: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.danger },
  liveText: { fontSize: 10, color: colors.danger, fontWeight: '800' },
  vsText: { fontSize: 16, fontWeight: '800', color: colors.text },
  oddBtn: {
    flex: 1, backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 12, paddingVertical: 10, paddingHorizontal: 10,
  },
  oddLabel: { fontSize: 12, color: colors.subtext },
  oddValue: { fontSize: 16, fontWeight: '800', color: colors.text },

  cardEventoLine: {
    backgroundColor: colors.card,
    borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: '#F1F5F9',
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  vsTextLine: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 4 },
  hora: { fontSize: 12, color: colors.subtext, marginTop: 2 },
  oddBtnSmall: {
    minWidth: 70,
    backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 8,
    alignItems: 'center',
  },
  oddSmallLabel: { fontSize: 10, color: colors.subtext },

  betslip: {
    position: 'absolute',
    left: 16, right: 16, bottom: 80,
    backgroundColor: colors.primary,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  betslipTitle: { color: 'white', fontWeight: '800' },
  badge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { color: '#111', fontWeight: '800', fontSize: 12 },
  pickRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pickText: { color: 'white', flex: 1, marginRight: 8 },
  pickOdd: { color: 'white', fontWeight: '800' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  totalText: { color: '#E2E8F0' },
  totalValue: { color: 'white', fontWeight: '800' },
  betslipBtn: {
    marginTop: 12,
    backgroundColor: colors.accent,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  betslipBtnText: { fontWeight: '800', color: '#111827' },
});
