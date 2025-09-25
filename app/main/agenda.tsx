// app/main/(tabs)/agenda.tsx
import React, { useMemo, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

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
};

type Cuota = { label: string; valor: number };
type Evento = {
  id: string;
  deporte: 'futbol' | 'tenis' | 'basket';
  liga: string;
  local: string;
  visitante: string;
  inicio: Date;
  enVivo: boolean;
  cuotas: Cuota[];
};

const BASE: Evento[] = [
  {
    id: 'ag-1',
    deporte: 'futbol',
    liga: 'Liga Colombiana',
    local: 'Cúcuta',
    visitante: 'Junior',
    inicio: new Date(Date.now() + 60 * 60 * 1000),
    enVivo: false,
    cuotas: [
      { label: 'Local', valor: 2.05 },
      { label: 'Empate', valor: 3.1 },
      { label: 'Visita', valor: 3.4 },
    ],
  },
  {
    id: 'ag-2',
    deporte: 'tenis',
    liga: 'ATP 500',
    local: 'Alcaraz',
    visitante: 'Tsitsipas',
    inicio: new Date(Date.now() + 5 * 60 * 60 * 1000),
    enVivo: false,
    cuotas: [
      { label: 'Alcaraz', valor: 1.55 },
      { label: 'Tsitsipas', valor: 2.6 },
    ],
  },
  {
    id: 'ag-3',
    deporte: 'basket',
    liga: 'NBA',
    local: 'Heat',
    visitante: 'Magic',
    inicio: new Date(Date.now() + 25 * 60 * 60 * 1000),
    enVivo: false,
    cuotas: [
      { label: 'Heat', valor: 1.8 },
      { label: 'Magic', valor: 2.1 },
    ],
  },
];

const filtros = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'maniana', label: 'Mañana' },
  { id: 'semana', label: 'Semana' },
];

export default function AgendaScreen() {
  const router = useRouter();
  const [selFiltro, setSelFiltro] = useState<'hoy' | 'maniana' | 'semana'>('hoy');

  const dataFiltrada = useMemo(() => {
    const now = new Date();
    const end = new Date(now);
    if (selFiltro === 'hoy') end.setHours(23, 59, 59, 999);
    if (selFiltro === 'maniana') {
      const tomorrow = new Date(now);
      tomorrow.setDate(now.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      const tomorrowEnd = new Date(tomorrow);
      tomorrowEnd.setHours(23, 59, 59, 999);
      return BASE.filter(e => e.inicio >= tomorrow && e.inicio <= tomorrowEnd);
    }
    if (selFiltro === 'semana') {
      end.setDate(now.getDate() + 7);
    }
    return BASE.filter(e => e.inicio <= end && e.inicio >= now);
  }, [selFiltro]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Agenda</Text>
        <Pressable style={styles.headerBtn} onPress={() => console.log()}>
          <Ionicons name="radio-outline" size={16} color="white" />
          <Text style={styles.headerBtnText}>En vivo</Text>
        </Pressable>
      </View>

      {/* Filtros */}
      <View style={styles.filtersRow}>
        {filtros.map(f => {
          const active = selFiltro === (f.id as any);
          return (
            <Pressable
              key={f.id}
              onPress={() => setSelFiltro(f.id as any)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={dataFiltrada}
        keyExtractor={e => e.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => (
          <AgendaCard
            evento={item}
            onOpen={() => console.log()}
            onRecordatorio={() => {/* aquí podrías programar notif */}}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="calendar-clock" size={24} color={colors.subtext} />
            <Text style={styles.emptyText}>No hay eventos en este rango.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function AgendaCard({
  evento,
  onOpen,
  onRecordatorio,
}: {
  evento: Evento;
  onOpen: () => void;
  onRecordatorio: () => void;
}) {
  return (
    <Pressable style={styles.card} onPress={onOpen}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={styles.liga}>{evento.liga}</Text>
        <Text style={styles.hora}>
          {evento.inicio.toLocaleDateString('es-CO', { weekday: 'short', day: '2-digit', month: 'short' })}{' '}
          · {evento.inicio.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>

      <Text style={styles.vs}>{evento.local} vs {evento.visitante}</Text>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {evento.cuotas.slice(0, 3).map(c => (
          <View key={c.label} style={styles.oddPill}>
            <Text style={styles.oddLabel}>{c.label}</Text>
            <Text style={styles.oddValue}>{c.valor.toFixed(2)}</Text>
          </View>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Pressable style={[styles.btn, styles.btnPrimary]} onPress={onOpen}>
          <Ionicons name="stats-chart" size={16} color="white" />
          <Text style={styles.btnPrimaryText}>Ver mercados</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnGhost]} onPress={onRecordatorio}>
          <Ionicons name="notifications-outline" size={16} color={colors.primary} />
          <Text style={styles.btnGhostText}>Recordatorio</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 6,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.text },
  headerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 10,
  },
  headerBtnText: { color: 'white', fontWeight: '700' },

  filtersRow: {
    flexDirection: 'row', gap: 10,
    paddingHorizontal: 16, paddingVertical: 8,
  },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 999, borderWidth: 1, borderColor: colors.primarySoft,
    backgroundColor: '#EEF7F1',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.primaryDark, fontWeight: '700' },
  chipTextActive: { color: 'white' },

  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1, borderColor: '#F1F5F9',
  },
  liga: { fontSize: 12, color: colors.subtext },
  hora: { fontSize: 12, color: colors.subtext },
  vs: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 4 },
  oddPill: {
    minWidth: 78,
    backgroundColor: '#F8FAFC',
    borderWidth: 1, borderColor: '#E2E8F0',
    borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10,
    alignItems: 'center',
  },
  oddLabel: { fontSize: 10, color: colors.subtext },
  oddValue: { fontSize: 15, fontWeight: '800', color: colors.text },

  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12,
  },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: 'white', fontWeight: '700' },
  btnGhost: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: colors.primarySoft },
  btnGhostText: { color: colors.primary, fontWeight: '700' },

  empty: {
    alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 40,
  },
  emptyText: { color: colors.subtext },
});
