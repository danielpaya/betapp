// app/main/(modals)/coin-flip.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Pressable, TextInput, Animated, Easing, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../../contexts/ThemeContext';
import { useAuth } from '../../../contexts/AuthContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';

export default function CoinFlipModal() {
  const { theme } = useTheme();
  const { profile, withdraw, deposit, refreshProfile } = useAuth();

  // Formatea "1234567" -> "1.234.567" (COP sin decimales)
  const formatCOPInline = (digits: string) =>
    new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(
      Number(digits || '0')
    );

  // Convierte "5.000" o "50,000" -> 5000
  const parseDigits = (txt: string) => txt.replace(/[^\d]/g, '');


  //------ CONFIGURACION ------//
  const BASE_MULTIPLIER = 2;
  const MIN_BET = 1;
  const MIN_COINS_MULTI = 2;
  const MAX_COINS_MULTI = 5;
  const PARTIAL_RETURN = 0.30;

  // ------ ESTADOS DE UI/JUEGO ------//
  const [mode, setMode] = useState<'normal' | 'multi'>('normal');
  const [betStr, setBetStr] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);


  const bet = useMemo(() => {
    const digits = parseDigits(betStr);
    const v = parseInt(digits || '0', 10);
    return Number.isFinite(v) ? v : 0;
  }, [betStr]);

  const [coinCount, setCoinCount] = useState<number>(MIN_COINS_MULTI);
  const [phase, setPhase] = useState<'idle' | 'running' | 'settled'>('idle');
  const [flips, setFlips] = useState<Array<'heads' | 'tails'>>([]);
  const [payout, setPayout] = useState<number>(0);
  const [restFace, setRestFace] = useState<'heads' | 'tails'>('heads');


  // ------ ANIMACION ------ //
  const spin = useRef(new Animated.Value(0)).current;

  // Interpolación de rotación (0→1 → 0→360°)
  const rotateY = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  // Opcional: para simular cara/cruz visualmente sin imágenes, usamos opacidades:
  const frontOpacity = spin.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 1], // cara visible al inicio y al final
  });
  const backOpacity = spin.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1, 0], // cruz visible a mitad de giro
  });

  // ---- Sonido ----
  const [sound, setSound] = useState<Audio.Sound | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Asegúrate de tener este archivo; si no, comenta estas 3 líneas
        const { sound: s } = await Audio.Sound.createAsync(
          // pon tu ruta real aquí si difiere
          require('../../../assets/sounds/coin.mp3')
        );
        if (mounted) setSound(s);
      } catch {
        // Si no hay archivo, seguimos sin sonido
      }
    })();

    return () => {
      mounted = false;
      if (sound) sound.unloadAsync().catch(() => {});
    };
  }, []);

  // helper para reproducir "cling"
  const playCoinSound = async () => {
    try {
      if (sound) {
        await sound.replayAsync();
      }
    } catch {}
  };


  // ------ SALDO DISPONIBLE ------ //
  const balance = typeof profile?.points === 'number' ? profile.points : 0;

  // ------ VALIDACION DE LA APUESTA ------ //
  const betError = useMemo(() => {
    if (!betStr) return 'Ingresa un monto';
    if (bet < MIN_BET) return `Mínimo ${MIN_BET}`;
    if (bet > balance) return 'Saldo insuficiente';
    return null;
  }, [betStr, bet, balance]);

  const canPlay = !betError && !errorMsg && phase !== 'running';

  const onChangeBet = (txt: string) => {
    const digits = parseDigits(txt);
    // Muestra con puntos
    setBetStr(digits ? formatCOPInline(digits) : '');
  };


  // ------ SIMULACION DE LANZAMIENTOS ------ //
  function flipN(n: number): Array<'heads' | 'tails'> {
    const arr: Array<'heads' | 'tails'> = [];
    for (let i = 0; i < n; i++) {
      arr.push(Math.random() < 0.5 ? 'heads' : 'tails');
    }
    return arr;
  }

  // ------ JUGAR ------ //
  const onPlay = async () => {
    if (!canPlay) return;

    setErrorMsg(null);

    // 1) Debitar la apuesta antes de jugar
    try {
      await withdraw(bet, {
        source: 'COIN_FLIP',
        kind: 'GAME',
        meta: { game: 'COIN_FLIP', bet },
        idempotencyKey: `coinflip:bet:${Date.now()}`,
      });

    } catch {
      setErrorMsg('No se pudo debitar la apuesta. Intenta de nuevo.');
      return;
    }

    setPhase('running');
    const n = mode === 'normal' ? 1 : coinCount;

    // --- helpers locales de animación ---
    const animateOneFlip = (duration = 1500) =>
      new Promise<void>((resolve) => {
        spin.setValue(0);
        Animated.timing(spin, {
          toValue: 1,
          duration,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(() => {
          spin.setValue(0); // volver a reposo
          resolve();
        });
      });

    const runFlipSequence = async (sequence: Array<'heads' | 'tails'>, perFlip = 1500) => {
      for (let i = 0; i < sequence.length; i++) {
        // ⚠️ clave: fijar la cara destino ANTES de animar esa vuelta
        setRestFace(sequence[i]);
        await playCoinSound();
        await animateOneFlip(perFlip);
      }
    };
    // --- fin helpers locales ---

    // 2) Resultado REAL (precalculado)
    const result = flipN(n);

    // 3) Animar N vueltas sincronizadas con ese resultado
    await runFlipSequence(result, mode === 'normal' ? 1500 : 1500);

    // 4) Mostrar historial y cara final (última del resultado)
    setFlips(result);
    setRestFace(result[result.length - 1]);

    // 5) Cálculo del premio (incluye parcial en multi)
    const hits = result.filter((x) => x === 'heads').length;
    let prize = 0;
    if (mode === 'normal') {
      prize = result[0] === 'heads' ? bet * BASE_MULTIPLIER : 0;
    } else {
      if (hits === n) {
        prize = bet * Math.pow(BASE_MULTIPLIER, n);
      } else if (hits > 0) {
        prize = Math.floor(bet * (hits / n) * PARTIAL_RETURN);
      } else {
        prize = 0;
      }
    }

    // 6) Acreditar premio (si corresponde) y refrescar saldo
    try {
      if (prize > 0) {
        await deposit(prize, {
          source: 'COIN_FLIP',
          kind: 'REFUND',
          meta: { game: 'COIN_FLIP', result: 'WIN', prize },
          idempotencyKey: `coinflip:win:${Date.now()}`,
        });
      }

      await refreshProfile();
    } catch {
      setErrorMsg('Hubo un problema acreditando/actualizando el saldo.');
    }

    setPayout(prize);
    setPhase('settled');
  };


  const faceLabel = (f: 'heads' | 'tails') => (f === 'heads' ? 'Cara' : 'Cruz');
  const opposite = (f: 'heads' | 'tails') => (f === 'heads' ? 'tails' : 'heads');


  // 👇 agregada: la estabas usando en el JSX
  const reset = () => {
    setFlips([]);
    setPayout(0);
    setPhase('idle');
    setErrorMsg(null);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    
    <ScrollView
              contentContainerStyle={{ paddingBottom: 24 }} // margen bajo para respirar
              showsVerticalScrollIndicator={false}
            >
    
    <View
      style={{
        flex: 1,
        backgroundColor: theme.background,
        padding: 20,
        gap: 16,
      }}
    >
      {/* Título */}
      <Text style={{ color: theme.text, fontSize: 20, fontWeight: '700' }}>
        Coin Flip (gana si sale cara)
      </Text>

      {/* Saldo */}
      <Text style={{ color: theme.subtext, fontSize: 13 }}>
        Saldo actual:{' '}
        <Text style={{ color: theme.text, fontWeight: '700' }}>
          {new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            maximumFractionDigits: 0,
          }).format(balance)}
        </Text>
      </Text>

      {/* Moneda animada */}
      <View style={{ alignItems: 'center', marginTop: 8, marginBottom: 2 }}>
        <Animated.View
          style={{
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: theme.coinbg,
            justifyContent: 'center',
            alignItems: 'center',
            transform: [{ rotateY }],
            borderWidth: 1,
            borderColor: (theme.subtext ?? '#000') + '22',
            shadowColor: '#000',
            shadowOpacity: 0.08,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
            elevation: 2,
          }}
        >
          {/* CARA FRONTAL = cara "en reposo" (resultado final) */}
          <Animated.Text
            style={{
              position: 'absolute',
              opacity: frontOpacity,
              color: theme.text,
              fontWeight: '800',
              fontSize: 18,
            }}
          >
            {faceLabel(restFace)}
          </Animated.Text>

          {/* DORSO = la contraria, para que en la mitad del giro se vea la otra cara */}
          <Animated.Text
            style={{
              position: 'absolute',
              opacity: backOpacity,
              color: theme.subtext,
              fontWeight: '800',
              fontSize: 18,
            }}
          >
            {faceLabel(opposite(restFace))}
          </Animated.Text>
        </Animated.View>
      </View>

      {/* ---------AAAAAAAAAAAAAAAA-----------*/}

      {/* Card de configuración */}
      <View
        style={{
          backgroundColor: theme.card,
          borderRadius: 16,
          padding: 16,
          gap: 12,
          borderWidth: 1,
          borderColor: (theme.subtext ?? '#000') + '22',
        }}
      >
        {/* Apuesta */}
        <View style={{ gap: 6 }}>
          <Text style={{ color: theme.text, fontWeight: '600' }}>Apuesta</Text>
          <TextInput
            value={betStr}
            onChangeText={onChangeBet}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={theme.subtext}
            style={{
              borderWidth: 1,
              borderColor: betError
                ? '#E11D48'
                : (theme.subtext ?? '#000') + '33',
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              color: theme.text,
              backgroundColor: theme.background,
              fontSize: 16,
            }}
          />
          {!!betError && (
            <Text style={{ color: '#E11D48', fontSize: 12 }}>{betError}</Text>
          )}
        </View>

        {/* Modo */}
        <View style={{ gap: 8 }}>
          <Text style={{ color: theme.text, fontWeight: '600' }}>Modo</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              onPress={() => setMode('normal')}
              style={{
                flex: 1,
                backgroundColor:
                  mode === 'normal' ? theme.primary : theme.background,
                borderWidth: 1,
                borderColor: (theme.subtext ?? '#000') + '33',
                paddingVertical: 10,
                borderRadius: 10,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: mode === 'normal' ? '#fff' : theme.text,
                  fontWeight: '700',
                }}
              >
                Normal (1 moneda)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setMode('multi')}
              style={{
                flex: 1,
                backgroundColor:
                  mode === 'multi' ? theme.primary : theme.background,
                borderWidth: 1,
                borderColor: (theme.subtext ?? '#000') + '33',
                paddingVertical: 10,
                borderRadius: 10,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: mode === 'multi' ? '#fff' : theme.text,
                  fontWeight: '700',
                }}
              >
                Multi (varias)
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Cantidad de monedas (solo en multi) */}
        {mode === 'multi' && (
          <View style={{ gap: 8 }}>
            <Text style={{ color: theme.text, fontWeight: '600' }}>
              Cantidad de monedas (ganas solo si TODAS son cara, en caso contrario solo obtienes una fraccion de regreso)
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Pressable
                onPress={() =>
                  setCoinCount((c) => Math.max(MIN_COINS_MULTI, c - 1))
                }
                style={{
                  backgroundColor: theme.background,
                  borderWidth: 1,
                  borderColor: (theme.subtext ?? '#000') + '33',
                  borderRadius: 10,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                }}
              >
                <Text style={{ color: theme.text, fontSize: 18 }}>–</Text>
              </Pressable>

              <Text
                style={{
                  color: theme.text,
                  fontSize: 18,
                  width: 40,
                  textAlign: 'center',
                }}
              >
                {coinCount}
              </Text>

              <Pressable
                onPress={() =>
                  setCoinCount((c) => Math.min(MAX_COINS_MULTI, c + 1))
                }
                style={{
                  backgroundColor: theme.background,
                  borderWidth: 1,
                  borderColor: (theme.subtext ?? '#000') + '33',
                  borderRadius: 10,
                  paddingVertical: 8,
                  paddingHorizontal: 14,
                }}
              >
                <Text style={{ color: theme.text, fontSize: 18 }}>+</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Botón jugar */}
        <Pressable
          onPress={onPlay}
          disabled={!canPlay}
          style={{
            backgroundColor: canPlay
              ? theme.primary
              : (theme.subtext ?? '#777') + '88',
            paddingVertical: 12,
            borderRadius: 12,
            alignItems: 'center',
            marginTop: 4,
          }}
        >
          <Text style={{ color: '#fff', fontWeight: '700' }}>
            {phase === 'running' ? 'Lanzando...' : 'Jugar'}
          </Text>
        </Pressable>

        {errorMsg && (
          <Text style={{ color: '#E11D48', fontSize: 12, marginTop: 6 }}>
            {errorMsg}
          </Text>
)}

      </View>

      {/* Resultado */}
      {phase === 'settled' && (
        <View
          style={{
            backgroundColor: theme.card,
            borderRadius: 16,
            padding: 16,
            gap: 10,
            borderWidth: 1,
            borderColor: (theme.subtext ?? '#000') + '22',
          }}
        >
          <Text style={{ color: theme.text, fontWeight: '700' }}>
            Resultado
          </Text>

          <Text style={{ color: theme.subtext }}>
            {flips
              .map((f, i) => `${i + 1}: ${f === 'heads' ? 'Cara' : 'Cruz'}`)
              .join('  •  ')}
          </Text>

          {flips.length > 1 && (
            <Text style={{ color: theme.subtext }}>
              Aciertos: {flips.filter(f => f === 'heads').length}/{flips.length}
            </Text>
          )}

          <Text style={{ color: theme.text, fontSize: 16, fontWeight: '800' }}>
            {payout > 0
              ? `¡Ganaste ${new Intl.NumberFormat('es-CO', {
                  style: 'currency',
                  currency: 'COP',
                  maximumFractionDigits: 0,
                }).format(payout)}!`
              : 'Perdiste esta vez 😅'}
          </Text>
        </View>
      )}

      {/* Cerrar siempre visible */}
      <Pressable
        onPress={() => router.back()}
        style={{
          alignSelf: 'center',
          marginTop: 'auto',
          backgroundColor: theme.card,
          paddingVertical: 10,
          paddingHorizontal: 18,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: (theme.subtext ?? '#000') + '22',
        }}
      >
        <Text style={{ color: theme.text, fontWeight: '600' }}>Cerrar</Text>
      </Pressable>
    </View>
    </ScrollView>
    </SafeAreaView>
  );
}
