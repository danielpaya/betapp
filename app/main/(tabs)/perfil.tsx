// app/main/(tabs)/perfil.tsx
import React, { useMemo, useState, useCallback, useRef } from 'react';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { 
  View, 
  Text, 
  StyleSheet, 
  Pressable, 
  Switch, 
  Modal, 
  TextInput, 
  Alert, 
  Image, 
  ScrollView, 
  KeyboardAvoidingView, 
  Platform,
  Vibration, 
  InteractionManager
} from 'react-native';
import AntDesign from '@expo/vector-icons/AntDesign';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from "../../../contexts/ThemeContext";
import BellHistoryRow from '../../../components/BellHistoryRow';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import ListItem from '../../../components/ui/ListItem';
import BellLottie, { BellLottieHandle } from '../../../components/icons/BellLottie';
import Ionicons from '@expo/vector-icons/Ionicons'; // para el chevron (derecha)

export default function PerfilScreen() {
  const router = useRouter();
  const { user, profile, deposit, withdraw, updateProfile, logout, setDarkMode, uploadAvatar } = useAuth();

  const openVideo = () => {
    setTimeout(() => router.push('/main/(modals)/video'), 150);
  };

  const hapticTap = async () => {
    try {
      // iOS y Android (dispositivo físico). En simuladores suele NO sentirse.
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    // Fallback para Android si Haptics no se siente o el device es básico
    if (Platform.OS === 'android') Vibration.vibrate(100);
  };


  const openHistory = useCallback(() => {
    // 1) haptic inmediato
    hapticTap();

    // 2) (opcional) animar campana
    bellRef.current?.play?.();

    // 3) Dejar que se vea el press y navegar después de un frame + ~150ms
    //    (evitamos el API deprecado usando requestAnimationFrame)
    requestAnimationFrame(() => {
      setTimeout(() => {
        router.push('/main/(modals)/history');
      }, 1000);
    });
  }, [router]);



  const isAdmin = profile?.role === 'ADMIN';

  const { theme } = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  // --- helpers de formato COP ---
  const parseDigits = (s: string) => s.replace(/[^\d]/g, '');             // "450.000" -> "450000"
  const formatCOPInput = (s: string) => {
    const d = parseDigits(s);
    if (!d) return '';
    return d.replace(/\B(?=(\d{3})+(?!\d))/g, '.');                       // "450000" -> "450.000"
  };

  const bellRef = useRef<BellLottieHandle>(null);


  // Nombre mostrado (usa profile si existe, si no metadata de auth)
  const displayName = useMemo(() => {
    const p = profile;
    if (p?.name && String(p.name).trim() !== '') {
      const ln = p?.last_name ? ` ${p.last_name}` : '';
      return `${p.name}${ln}`;
    }
    const md = (user?.user_metadata ?? {}) as any;
    if (md?.name && String(md.name).trim() !== '') {
      const ln = md?.last_name ? ` ${md.last_name}` : '';
      return `${md.name}${ln}`;
    }
    return user?.email ?? 'Usuario';
  }, [profile, user]);

  const saldo = Number(profile?.points ?? 0);
  const saldoFmt = new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP', maximumFractionDigits: 0
  }).format(saldo);

  // Switches demo
  const [pushOn, setPushOn] = useState(true);
  const [emailOn, setEmailOn] = useState(true);
  const darkOn = Boolean(profile?.dark_mode);

  // Estado local para mostrar la foto recién tomada (preview)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  // Si llega una URL desde el perfil (Supabase), dejamos de usar el preview local
  React.useEffect(() => {
    if (profile?.avatar_url) setAvatarPreview(null);
  }, [profile?.avatar_url]);

  const onToggleDark = useCallback(async (v: boolean) => {
    try {
      await setDarkMode(v);   // actualiza BD + context.profile.dark_mode
    } catch (e: any) {
      console.log('Dark mode error', e);
    }
  }, [setDarkMode]);

  // ------ CAMARA ------ //

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso requerido', 'Activa el permiso de cámara para tomar tu foto de perfil.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });

    if (!result.canceled && result.assets?.length) {
      const localUri = result.assets[0].uri;
      setAvatarPreview(localUri); // se ve de inmediato
      try {
        await uploadAvatar(localUri); // sube en segundo plano
      } catch (e: any) {
        Alert.alert('No se pudo subir la foto', e?.message ?? 'Error desconocido');
      }
    }
  };


  const pickFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso requerido', 'Activa el permiso de galería para elegir una imagen.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.length) {
      const localUri = result.assets[0].uri;
      setAvatarPreview(localUri); // se ve de inmediato
      try {
        await uploadAvatar(localUri);
      } catch (e: any) {
        Alert.alert('No se pudo subir la imagen', e?.message ?? 'Error desconocido');
      }
    }

  };

  // ------ FIN CAMARA ------ //

  // ===== MODALES (deposit/withdraw) =====
  const [modalVisible, setModalVisible] = useState<null | 'deposit' | 'withdraw'>(null);
  const [amountText, setAmountText] = useState('');
  const closeMoneyModal = () => { setModalVisible(null); setAmountText(''); };

  const onConfirmMoney = async () => {
    const raw = String(amountText ?? '').trim();
    const digits = parseDigits(raw);            // "450.000" -> "450000"
    const amount = parseInt(digits || '0', 10); // 450000 (entero en COP)

    // Validaciones
    if (!digits || Number.isNaN(amount) || amount <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un número mayor que 0.');
      return;
    }

    try {
      if (modalVisible === 'deposit') {
        await deposit(amount, {
          source: 'PROFILE',
          kind: 'DEPOSIT',
          idempotencyKey: `profile:deposit:${Date.now()}`,
        });
      } else if (modalVisible === 'withdraw') {
        if (amount > saldo) {
          Alert.alert('Saldo insuficiente', 'No puedes retirar más que tu saldo actual.');
          return;
        }
        await withdraw(amount, {
          source: 'PROFILE',
          kind: 'WITHDRAW',
          idempotencyKey: `profile:withdraw:${Date.now()}`,
        });
      }
      closeMoneyModal();
    } catch (e: any) {
      Alert.alert('Operación no realizada', e?.message ?? 'Error');
      console.log('[Confirm error]', e);
    }
  };


  // ===== MODAL DE EDICIÓN DE PERFIL =====
  const [editOpen, setEditOpen] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [lastNameInput, setLastNameInput] = useState('');
  const [genderSel, setGenderSel] = useState<'male' | 'female' | 'other' | ''>('');
  const [savingEdit, setSavingEdit] = useState(false);


  const openEdit = () => {
    // Pre-cargamos lo actual como referencia visual; si el usuario borra y deja vacío, NO se actualiza
    setNameInput(profile?.name ?? '');
    setLastNameInput(profile?.last_name ?? '');
    setGenderSel((profile?.gender as any) || '');
    setEditOpen(true);
  };

  const closeEdit = () => {
    setEditOpen(false);
    setSavingEdit(false);
  };

  const GenderOption = ({
    value, label,
  }: { value: 'male' | 'female' | 'other'; label: string }) => {
    const selected = genderSel === value;
    return (
      <Pressable
        onPress={() => setGenderSel(value)}
        style={[styles.genderItem, selected && styles.genderItemSelected]}
      >
        <Text style={[styles.genderText, selected && styles.genderTextSelected]}>{label}</Text>
      </Pressable>
    );
  };

  const onSaveEdit = async () => {
    // Construimos payload SOLO con campos no vacíos y que hayan cambiado
    const payload: any = {};
    const nameTrim = nameInput.trim();
    const lastNameTrim = lastNameInput.trim();

    if (nameTrim !== '' && nameTrim !== (profile?.name ?? '')) {
      payload.name = nameTrim;
    }
    if (lastNameTrim !== '' && lastNameTrim !== (profile?.last_name ?? '')) {
      payload.last_name = lastNameTrim;
    }
    if (genderSel !== '' && genderSel !== (profile?.gender ?? '')) {
      payload.gender = genderSel;
    }

    const hasChanges = Object.keys(payload).length > 0;
    if (!hasChanges) {
      Alert.alert('Sin cambios', 'No modificaste ningún campo.');
      closeEdit();
      return;
    }

    try {
      setSavingEdit(true);
      await updateProfile(payload); // Actualiza metadata + tabla y sincroniza el context
      closeEdit();
    } catch (err: any) {
      Alert.alert('No se pudo actualizar', err?.message ?? 'Error');
      setSavingEdit(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: 24 }} // margen bajo para respirar
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              style={styles.avatar}
              onPress={takePhoto}           // tap corto: cámara
              onLongPress={pickFromLibrary} // mantener: galería
              hitSlop={10}
            >
              {(() => {
                const avatarUri = avatarPreview ?? profile?.avatar_url ?? null; // prioriza preview local
                if (avatarUri) {
                  return (
                    <Image
                      source={{ uri: avatarUri }}
                      style={{ width: 44, height: 44, borderRadius: 22 }}
                      resizeMode="cover"
                    />
                  );
                }
                return <MaterialCommunityIcons name="face-man-profile" size={28} color="white" />;
              })()}
            </Pressable>

            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{displayName}</Text>
              <Text style={styles.mail}>{user?.email}</Text>
            </View>
            <Pressable style={styles.edit} onPress={openEdit}>
              <AntDesign name="edit" size={16} color={theme.primary} />
              <Text style={styles.editText}>Editar</Text>
            </Pressable>
          </View>

          {/* Resumen */}
          <View style={styles.rowCards}>
            <View style={styles.cardSmall}>
              <Text style={styles.caption}>Saldo</Text>
              <Text style={styles.amount}>{saldoFmt}</Text>
            </View>

            <Pressable style={[styles.cardSmall, styles.cardPrimary]} onPress={() => setModalVisible('deposit')}>
              <Ionicons name="card-outline" size={18} color="white" />
              <Text style={styles.cardPrimaryText}>Depositar</Text>
            </Pressable>

            <Pressable style={[styles.cardSmall, styles.cardGhost]} onPress={() => setModalVisible('withdraw')}>
              <Ionicons name="cash-outline" size={18} color={theme.primary} />
              <Text style={styles.cardGhostText}>Retirar</Text>
            </Pressable>
          </View>

          {/* Listado (decorativo) */}
          <View style={{ paddingHorizontal: 16, gap: 10 }}>
            <ProfileListItem
              icon={
                <View
                  style={{
                    width: 36, height: 36, borderRadius: 18,
                    borderWidth: 1, borderColor: theme.primarySoft,
                    alignItems: 'center', justifyContent: 'center',
                    backgroundColor: theme.isDark ? '#0f2231' : '#EEF7F1',
                  }}
                >
                  <BellLottie ref={bellRef} size={28} />
                </View>
              }
              title="Historial de apuestas"
              subtitle="Revisa tus tickets y estados"
              right={<Ionicons name="chevron-forward" size={18} color={theme.subtext} />}
              onPress={openHistory}
            />

            <ProfileListItem
              icon={<MaterialCommunityIcons name="video-outline" size={22} color={theme.primary} />
}            // opcional
              title="Video"
              subtitle="Ver (y reemplazar si eres admin)"
              onPress={openVideo}
            />

            <ProfileListItem
              icon={<Ionicons name="shield-checkmark-outline" size={20} color={theme.primaryDark} />}
              title="Verificación de cuenta"
              subtitle="Identidad y documentos"
              onPress={() => {}}
            />
            <ProfileListItem
              icon={<Ionicons name="medkit-outline" size={20} color={theme.primaryDark} />}
              title="Juego responsable"
              subtitle="Límites y autoexclusión"
              onPress={() => {}}
            />

            {isAdmin && (
              <ProfileListItem
                icon={<Ionicons name="create-outline" size={20} color={theme.primaryDark} />}
                title="Crear apuesta"
                subtitle="Publica un nuevo evento"
                onPress={() => router.push('/main/(modals)/create-bet')}
              />
            )}

            {isAdmin && (
              <ProfileListItem
                icon={<Ionicons name="checkmark-circle-outline" size={20} color={theme.primaryDark} />}
                title="Apuestas creadas"
                subtitle="Revisa las apuestas que estan en curso"
                onPress={() => router.push('/main/(modals)/manage-bets')}
              />
            )}

          </View>

          {/* Preferencias */}
          <Text style={styles.sectionTitle}>Preferencias</Text>
          <View style={{ paddingHorizontal: 16, gap: 10 }}>
            <ToggleRow title="Notificaciones Push" value={pushOn} onValueChange={setPushOn} />
            <ToggleRow title="Notificaciones por correo" value={emailOn} onValueChange={setEmailOn} />
            <ToggleRow title="Modo oscuro" value={darkOn} onValueChange={onToggleDark} />
          </View>

          {/* Salir */}
          <View style={{ padding: 16 }}>
            <Pressable
              style={styles.logout}
              onPress={async () => {
                try {
                  await logout();
                  router.replace('/(auth)/login');
                } catch (e) {
                  console.log('Error al cerrar sesión:', e);
                }
              }}
            >
              <Ionicons name="log-out-outline" size={18} color="white" />
              <Text style={styles.logoutText}>Cerrar sesión</Text>
            </Pressable>
          </View>
          </ScrollView>
        </KeyboardAvoidingView>

      {/* ===== MODAL DE DEPÓSITO/RETIRO ===== */}
      <Modal visible={modalVisible !== null} transparent animationType="fade" onRequestClose={closeMoneyModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {modalVisible === 'deposit' ? 'Depositar' : 'Retirar'}
            </Text>
            <Text style={styles.modalHint}>
              {modalVisible === 'deposit'
                ? 'Ingresa un monto mayor a 0.'
                : `Saldo disponible: ${saldoFmt}. Ingresa un monto mayor a 0 y no mayor a tu saldo.`}
            </Text>

            <TextInput
              value={amountText}
              onChangeText={(t) => setAmountText(formatCOPInput(t))} 
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={theme.subtext}
              selectionColor={theme.primary}
              style={styles.modalInput}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Pressable style={[styles.modalBtn, styles.modalCancel]} onPress={closeMoneyModal}>
                <Text style={[styles.modalBtnText, { color: theme.primaryDark }]}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalConfirm, !amountText.trim() && { opacity: 0.5 }]}
                onPress={onConfirmMoney}
                disabled={!amountText.trim()}
              >
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Confirmar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===== MODAL EDITAR PERFIL ===== */}
      <Modal visible={editOpen} transparent animationType="fade" onRequestClose={closeEdit}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Editar perfil</Text>
            <Text style={styles.modalHint}>Deja campos en blanco si no deseas cambiarlos.</Text>

            <Text style={styles.label}>Nombre</Text>
            <TextInput
              value={nameInput}
              onChangeText={setNameInput}
              placeholder={profile?.name ?? 'Nombre'}
              placeholderTextColor={theme.subtext}
              selectionColor={theme.primary}
              style={styles.modalInput}
            />

            <Text style={styles.label}>Apellido</Text>
            <TextInput
              value={lastNameInput}
              onChangeText={setLastNameInput}
              placeholder={profile?.last_name ?? 'Apellido'}
              placeholderTextColor={theme.subtext}
              selectionColor={theme.primary}
              style={styles.modalInput}
            />

            <Text style={styles.label}>Género</Text>
            <View style={styles.genderGroup}>
              <GenderOption value="male" label="Hombre" />
              <GenderOption value="female" label="Mujer" />
              <GenderOption value="other" label="otro" />
            </View>
            <Text style={[styles.modalHint, { marginTop: -6 }]}>
              Si no seleccionas ninguno, el género no se actualiza.
            </Text>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Pressable style={[styles.modalBtn, styles.modalCancel]} onPress={closeEdit} disabled={savingEdit}>
                <Text style={[styles.modalBtnText, { color: theme.primaryDark }]}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.modalBtn, styles.modalConfirm]}
                onPress={onSaveEdit}
                disabled={savingEdit}
              >
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>
                  {savingEdit ? 'Guardando...' : 'Guardar'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

/* ------ helpers visuales ------ */
/* ------ helpers visuales ------ */


function ProfileListItem({ 
  icon, title, subtitle, right, onPress }: 
  { 
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress: () => void; }) {
  const { theme } = useTheme();
  const s = React.useMemo(() => makeStyles(theme), [theme]);

  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: theme.primarySoft, borderless: false }}
      style={({ pressed }) => [
        s.item,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
      ]}
    >
      <View style={s.itemIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={s.itemTitle}>{title}</Text>
        {subtitle ? <Text style={s.itemSub}>{subtitle}</Text> : null}
      </View>
      {right ?? <AntDesign name="right" size={16} color={theme.subtext} />}
    </Pressable>
  );
}


function ToggleRow({
  title, value, onValueChange,
}: {
  title: string; value: boolean; onValueChange: (v: boolean) => void;
}) {
  const { theme } = useTheme();
  const s = React.useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={s.toggleRow}>
      <Text style={s.toggleTitle}>{title}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: theme.divider, true: theme.primarySoft }}
        thumbColor={value ? theme.primary : '#f5f5f5'}
      />
    </View>
  );
}


/* ------ estilos ------ */
function makeStyles(theme: {
  background: string;
  card: string;
  text: string;
  subtext: string;
  primary: string;
  primaryDark: string;
  primarySoft: string;
  divider: string;
  accent: string;
  danger: string;
  isDark: boolean;
}) {
  const isDark = theme.isDark;

  // tonos utilitarios para oscuro (suaves/translúcidos)
  const ghostBg = isDark ? 'rgba(255,255,255,0.06)' : '#ECFDF5';
  const ghostBorder = isDark ? 'rgba(255,255,255,0.12)' : theme.primarySoft;
  const inputBg = isDark ? theme.card : '#F9FAFB';

  return StyleSheet.create({
    header: {
      backgroundColor: theme.card, margin: 16, borderRadius: 16, padding: 16,
      flexDirection: 'row', alignItems: 'center', gap: 12,
      borderWidth: 1, borderColor: theme.divider,
    },
    avatar: {
      width: 44, height: 44, borderRadius: 22, backgroundColor: theme.primary,
      alignItems: 'center', justifyContent: 'center',
    },
    name: { fontSize: 16, fontWeight: '800', color: theme.text },
    mail: { fontSize: 12, color: theme.subtext },
    edit: {
      flexDirection: 'row', alignItems: 'center', gap: 6,
      paddingHorizontal: 10, paddingVertical: 8, backgroundColor: ghostBg, borderRadius: 10,
      borderWidth: 1, borderColor: ghostBorder,
    },
    editText: { color: theme.primary, fontWeight: '700' },

    rowCards: {
      paddingHorizontal: 16, flexDirection: 'row', gap: 12,
      marginBottom: 16, // <-- más espacio debajo
    },
    cardSmall: {
      flex: 1, backgroundColor: theme.card, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: theme.divider, alignItems: 'center', justifyContent: 'center', gap: 4,
    },
    caption: { fontSize: 12, color: theme.subtext },
    amount: { fontSize: 16, fontWeight: '800', color: theme.text },

    cardPrimary: { backgroundColor: theme.primary, flexDirection: 'row', gap: 6 },
    cardPrimaryText: { color: 'white', fontWeight: '800' },

    // ESTE era el que se veía "verde agua" fijo en claro
    cardGhost: {
      backgroundColor: ghostBg,
      borderWidth: 1, borderColor: ghostBorder,
      flexDirection: 'row', gap: 6
    },
    cardGhostText: { color: theme.primary, fontWeight: '800' },

    sectionTitle: {
      marginTop: 18, marginBottom: 8, paddingHorizontal: 16,
      fontSize: 14, fontWeight: '800', color: theme.subtext
    },

    item: {
      backgroundColor: theme.card, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: theme.divider,
      flexDirection: 'row', alignItems: 'center', gap: 12,
      marginBottom: 10, // un poco de aire entre filas
    },
    itemIcon: {
      width: 36, height: 36, borderRadius: 18, backgroundColor: ghostBg,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, borderColor: ghostBorder,
    },
    itemTitle: { fontWeight: '700', color: theme.text },
    itemSub: { fontSize: 12, color: theme.subtext },

    toggleRow: {
      backgroundColor: theme.card, borderRadius: 14, padding: 14,
      borderWidth: 1, borderColor: theme.divider,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    },
    toggleTitle: { fontWeight: '700', color: theme.text },

    logout: {
      backgroundColor: theme.primaryDark, borderRadius: 12, paddingVertical: 12,
      alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8,
    },
    logoutText: { color: 'white', fontWeight: '800' },

    /* MODAL base */
    modalBackdrop: {
      flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center',
      padding: 12,
    },
    modalCard: {
      width: '92%', backgroundColor: theme.card, borderRadius: 14, padding: 16,
      borderWidth: 1, borderColor: theme.divider,
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: theme.text },
    modalHint: { marginTop: 6, color: theme.subtext },

    // <- aquí el texto no se veía: fondo y color ahora siguen el tema
    modalInput: {
      marginTop: 8, borderWidth: 1, borderColor: theme.divider, borderRadius: 10, padding: 10,
      fontSize: 16, backgroundColor: inputBg, color: theme.text,
    },

    modalBtn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
    modalCancel: {
      backgroundColor: ghostBg,
      borderWidth: 1, borderColor: ghostBorder
    },
    modalConfirm: { backgroundColor: theme.primary },
    modalBtnText: { fontWeight: '800' },

    // selector de género
    genderGroup: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 6, flexWrap: 'wrap' },
    genderItem: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.divider, borderRadius: 8 },
    genderItemSelected: { backgroundColor: theme.primary, borderColor: theme.primary },
    genderText: { color: theme.text },
    genderTextSelected: { color: 'white', fontWeight: '600' },

    label: { marginTop: 10, color: theme.text, fontWeight: '700' },
  });
}

