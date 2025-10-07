// app/main/(tabs)/chat.tsx
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  FlatList,
  TextInput,
  Modal,
  Alert,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';
import { supabase } from '../../../utils/supabase';

type ChatListItem = {
  chat_id: string;
  other_id: string;
  name: string | null;
  last_name: string | null;
  email: string | null;
  avatar_url: string | null;
  last_message: string | null;
  last_message_at: string | null;
};

export default function ChatListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);

  const [items, setItems] = useState<ChatListItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal "nuevo chat"
  const [openNew, setOpenNew] = useState(false);
  const [email, setEmail] = useState('');

  const fetchChats = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data, error } = await supabase.rpc('list_my_chats');
    if (error) {
      Alert.alert('Error', error.message);
      setLoading(false);
      return;
    }

    setItems((data ?? []) as ChatListItem[]);
    setLoading(false);
  }, [user]);


  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  const openChat = (chatId: string) => {
    router.push({
      pathname: '/main/chat/[chatId]',
      params: { chatId },
    });
  };

  const createChatByEmail = useCallback(async () => {
  try {
    const emailTrim = email.trim().toLowerCase();
    if (!emailTrim) { Alert.alert('Correo requerido'); return; }
    if (!user) return;
    if (emailTrim === (user.email?.toLowerCase() ?? '')) {
      Alert.alert('Inválido', 'No puedes chatear contigo mismo.');
      return;
    }

    // Llamada al RPC (una sola operación atómica)
    const { data: newChatId, error } = await supabase
      .rpc('create_or_get_chat', { target_email: emailTrim });

    if (error) {
      const msg = String(error.message || '').toUpperCase();
      if (msg.includes('USER_NOT_FOUND')) {
        Alert.alert('No encontrado', 'No existe un usuario con ese correo.');
      } else if (msg.includes('CANNOT_CHAT_WITH_SELF')) {
        Alert.alert('Inválido', 'No puedes chatear contigo mismo.');
      } else {
        Alert.alert('No se pudo crear el chat', error.message);
      }
      return;
    }

    setOpenNew(false);
    setEmail('');
    openChat(String(newChatId));
  } catch (e: any) {
    Alert.alert('No se pudo crear el chat', e?.message ?? 'Error');
  }
}, [email, user]);


  const renderItem = ({ item }: { item: ChatListItem }) => {
    const display = item.name
      ? `${item.name}${item.last_name ? ' ' + item.last_name : ''}`
      : item.email ?? 'Usuario';

    return (
      <Pressable style={s.row} onPress={() => openChat(item.chat_id)}>
        {item.avatar_url ? (
          <Image source={{ uri: item.avatar_url }} style={s.avatar} />
        ) : (
          <View style={[s.avatar, s.avatarFallback]}>
            <MaterialCommunityIcons name="account" size={20} color="#fff" />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{display}</Text>
          {item.last_message ? (
            <Text style={s.sub} numberOfLines={1}>
              {item.last_message}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.subtext} />
      </Pressable>
    );
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.background }}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={{ flex: 1 }}
            >
        {/* Header con paddingSafeArea */}
        <View style={[s.header, { paddingTop: insets.top }]}>
          <Text style={s.headerTitle}>Chats</Text>
          <Pressable style={s.newBtn} onPress={() => setOpenNew(true)}>
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={s.newBtnText}>Nuevo</Text>
          </Pressable>
        </View>

        <FlatList
          data={items}
          keyExtractor={(it) => it.chat_id}
          contentContainerStyle={{ padding: 12 }}
          renderItem={renderItem}
          ListEmptyComponent={
            !loading ? (
              <View style={s.empty}>
                <MaterialCommunityIcons
                  name="chat-outline"
                  size={24}
                  color={theme.subtext}
                />
                <Text style={s.sub}>No tienes chats. Crea uno nuevo.</Text>
              </View>
            ) : null
          }
        />

        {/* Modal: crear chat por correo */}
        <Modal
          visible={openNew}
          transparent
          animationType="fade"
          onRequestClose={() => setOpenNew(false)}
        >
          <View style={s.modalBackdrop}>
            <View style={s.modalCard}>
              <Text style={s.modalTitle}>Nuevo chat</Text>
              <Text style={s.sub}>Escribe el correo del otro usuario</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="correo@dominio.com"
                placeholderTextColor={theme.subtext}
                style={s.input}
              />
              <View style={s.modalActions}>
                <Pressable style={[s.btn, s.btnGhost]} onPress={() => setOpenNew(false)}>
                  <Text style={[s.btnText, { color: theme.primaryDark }]}>
                    Cancelar
                  </Text>
                </Pressable>
                <Pressable style={[s.btn, s.btnPrimary]} onPress={createChatByEmail}>
                  <Text style={[s.btnText, { color: '#fff' }]}>Crear</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(theme: any) {
  const ghostBg = theme.isDark ? 'rgba(255,255,255,0.06)' : '#ECFDF5';
  const ghostBorder = theme.isDark ? 'rgba(255,255,255,0.12)' : theme.primarySoft;

  return StyleSheet.create({
    header: {
      paddingHorizontal: 16,
      paddingBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.background,
    },
    headerTitle: { fontSize: 20, fontWeight: '800', color: theme.text },
    newBtn: {
      flexDirection: 'row',
      gap: 6,
      backgroundColor: theme.primary,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      alignItems: 'center',
    },
    newBtnText: { color: '#fff', fontWeight: '700' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.card,
      borderRadius: 14,
      padding: 12,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    avatar: { width: 42, height: 42, borderRadius: 21 },
    avatarFallback: {
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { color: theme.text, fontWeight: '800' },
    sub: { color: theme.subtext },
    empty: { alignItems: 'center', gap: 8, paddingVertical: 40 },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 12,
    },
    modalCard: {
      width: '92%',
      backgroundColor: theme.card,
      borderRadius: 14,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: theme.text },
    input: {
      marginTop: 8,
      borderWidth: 1,
      borderColor: theme.divider,
      borderRadius: 10,
      padding: 10,
      fontSize: 16,
      backgroundColor: theme.isDark ? theme.card : '#F9FAFB',
      color: theme.text,
    },
    modalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
    btn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
    btnPrimary: { backgroundColor: theme.primary },
    btnGhost: { backgroundColor: ghostBg, borderWidth: 1, borderColor: ghostBorder },
    btnText: { fontWeight: '800' },
  });
}
