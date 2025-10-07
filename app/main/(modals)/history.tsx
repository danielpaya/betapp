// app/main/(modals)/history.tsx
import { useEffect, useState, useCallback, memo } from 'react';
import { View, FlatList, RefreshControl, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '@/utils/supabase';
import { useTheme } from '@/contexts/ThemeContext';

type Row = {
  id: string;
  direction: 'IN' | 'OUT';
  kind: 'BET' | 'REFUND' | 'GAME' | 'DEPOSIT' | 'WITHDRAW';
  source: string;               // 'SPORTS_BET' | 'COIN_FLIP' | 'PROFILE' | ...
  ref_id: string | null;
  amount: number;
  meta: any;                    // { team_a, team_b, selection: 'A'|'B'|'DRAW', ... }
  created_at: string;
};

type FilterKey = 'todo' | 'apuestas' | 'reembolsos' | 'juegos' | 'depositos' | 'retiros';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'todo',        label: 'Todo' },
  { key: 'apuestas',    label: 'Apuestas' },
  { key: 'reembolsos',  label: 'Reembolsos' },
  { key: 'juegos',      label: 'Juegos' },
  { key: 'depositos',   label: 'Depósitos' },
  { key: 'retiros',     label: 'Retiros' },
];

export default function HistoryModal() {
  const { theme }   = useTheme();
  const router       = useRouter();
  const [filter, setFilter] = useState<FilterKey>('todo');
  const [rows, setRows]     = useState<Row[]>([]);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (reset = false) => {
      setLoading(true);
      const { data, error } = await supabase.rpc('list_my_history', {
        p_filter: filter,
        p_limit: 40,
        p_offset: reset ? 0 : offset,
      });
      setLoading(false);
      if (error) {
        console.error('list_my_history error:', error);
        return;
      }
      const chunk = (data ?? []) as Row[];
      setRows(prev => (reset ? chunk : [...prev, ...chunk]));
      setOffset(prev => (reset ? chunk.length : prev + chunk.length));
    },
    [filter, offset]
  );

  useEffect(() => { load(true); }, [filter, load]);

  // Marcar como visto (limpia "novedades")
  useEffect(() => { (async () => { await supabase.rpc('mark_history_seen'); })(); }, []);

  // --- Header con Volver + título
  const Header = (
    <View style={{ paddingHorizontal: 12, paddingBottom: 8, backgroundColor: theme.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999,
            backgroundColor: theme.card, borderWidth: 1, borderColor: theme.divider,
            marginRight: 8,
          }}
        >
          <Text style={{ color: theme.text, fontWeight: '600' }}>{'< Volver'}</Text>
        </TouchableOpacity>
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700' }}>Historial</Text>
      </View>

      {/* Filtros tipo chips */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => { setFilter(f.key); setOffset(0); }}
              style={{
                paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999,
                backgroundColor: active ? theme.primarySoft : theme.card,
                borderWidth: 1, borderColor: active ? theme.primary : theme.divider,
              }}
            >
              <Text style={{ color: active ? theme.primaryDark : theme.text, fontWeight: active ? '700' : '500' }}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        ListHeaderComponent={Header}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(true)} />}
        onEndReached={() => !loading && load(false)}
        onEndReachedThreshold={0.6}
        contentContainerStyle={{ paddingBottom: 16 }}
        renderItem={({ item }) => <HistoryRow row={item} />}
        ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: theme.divider }} />}
      />
    </SafeAreaView>
  );
}

/* ---------- Row ---------- */
const HistoryRow = memo(({ row }: { row: Row }) => {
  const { theme } = useTheme();
  const isIn = row.direction === 'IN';
  const amountColor = isIn ? theme.primaryDark : theme.danger;

  const teamsTitle =
    row.kind === 'BET' || (row.kind === 'REFUND' && row.source === 'SPORTS_BET')
      ? `${row?.meta?.team_a ?? 'Equipo A'} vs ${row?.meta?.team_b ?? 'Equipo B'}`
      : prettySource(row.source);

  const selectionLabel = getSelectionLabel(row?.meta?.selection, row?.meta?.team_a, row?.meta?.team_b);

  const subtitle =
    row.kind === 'BET'
      ? `Apuesta a ${selectionLabel}`
      : row.kind === 'REFUND'
      ? (row.source === 'SPORTS_BET' ? 'Ganancia' : 'Reembolso')
      : row.kind === 'GAME'
      ? 'Jugada'
      : row.kind === 'DEPOSIT'
      ? 'Depósito'
      : 'Retiro';

  return (
    <View
      style={{
        paddingHorizontal: 14, paddingVertical: 12,
        backgroundColor: theme.card, marginHorizontal: 10, marginVertical: 6,
        borderRadius: 14, borderWidth: 1, borderColor: theme.divider,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ maxWidth: '65%' }}>
          <Text style={{ color: theme.text, fontWeight: '700', fontSize: 18 }} numberOfLines={1}>
            {teamsTitle}
          </Text>
          <Text style={{ color: theme.subtext, marginTop: 2 }} numberOfLines={1}>
            {subtitle}
          </Text>
          {/* badge de source/kind */}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Badge label={prettySource(row.source)} />
            <Badge label={prettyKind(row.kind)} />
          </View>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: amountColor, fontWeight: '800', fontSize: 18 }}>
            {isIn ? '+' : '-'} {formatCOP(row.amount)}
          </Text>
          <Text style={{ color: theme.subtext, marginTop: 6 }}>
            {new Date(row.created_at).toLocaleString('es-CO')}
          </Text>
        </View>
      </View>
    </View>
  );
});

/* ---------- Helpers UI ---------- */
function Badge({ label }: { label: string }) {
  const { theme } = useTheme();
  return (
    <View
      style={{
        paddingVertical: 4, paddingHorizontal: 10,
        borderRadius: 999,
        backgroundColor: theme.primarySoft,
        borderWidth: 1, borderColor: theme.primary,
      }}
    >
      <Text style={{ color: theme.primaryDark, fontWeight: '600', fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function getSelectionLabel(
  selection?: 'A' | 'B' | 'DRAW',
  teamA?: string,
  teamB?: string
) {
  if (!selection) return '';
  if (selection === 'A') return teamA ?? 'Equipo A';
  if (selection === 'B') return teamB ?? 'Equipo B';
  return 'Empate';
}

function prettySource(src?: string) {
  if (!src) return '';
  if (src === 'SPORTS_BET') return 'Apuesta deportiva';
  if (src === 'COIN_FLIP') return 'Coin Flip';
  if (src === 'PROFILE') return 'Perfil';
  return src.replaceAll('_', ' ');
}

function prettyKind(kind: Row['kind']) {
  switch (kind) {
    case 'BET':       return 'Apuesta';
    case 'REFUND':    return 'Reembolso';
    case 'GAME':      return 'Juego';
    case 'DEPOSIT':   return 'Depósito';
    case 'WITHDRAW':  return 'Retiro';
    default:          return kind;
  }
}

function formatCOP(n: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(n ?? 0);
}
