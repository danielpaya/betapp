// app/main/chat/[chatId].tsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  RefreshControl,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '../../../utils/supabase';
import { useAuth } from '../../../contexts/AuthContext';
import { useTheme } from '../../../contexts/ThemeContext';

type Msg = {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  pending?: boolean;
};

type Other = {
  id: string;
  name: string | null;
  last_name: string | null;
  email: string | null;
  avatar_url: string | null;
};

export default function ChatScreen() {
  // Normaliza chatId (puede venir como string[])
  const params = useLocalSearchParams<{ chatId: string | string[] }>();
  const rawChatId = params.chatId;
  const cid = Array.isArray(rawChatId) ? rawChatId[0] : (rawChatId ?? '');

  const [refreshing, setRefreshing] = useState(false);

  // -------- Histórico (mueve esto ARRIBA de onRefresh)
  const loadMessages = useCallback(async () => {
    if (!cid) return;

    // 1) RPC
    const { data, error } = await supabase.rpc('chat_messages', {
      p_chat_id: cid,
      p_limit: 200,
    });
    if (!error && data) {
      setMsgs(data as Msg[]);
      scrollToBottom(false);
      return;
    }

    // 2) Fallback SELECT
    const { data: rows, error: e2 } = await supabase
      .from('messages')
      .select('id, chat_id, sender_id, content, created_at')
      .eq('chat_id', cid)
      .order('created_at', { ascending: true });

    if (!e2 && rows) {
      setMsgs(rows as Msg[]);
      scrollToBottom(false);
    }
  }, [cid]);

  // Ahora sí puedes usar loadMessages aquí
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadMessages();
    } finally {
      setRefreshing(false);
    }
  }, [loadMessages]);

  const router = useRouter();
  const { user } = useAuth();
  const { theme } = useTheme();
  const s = useMemo(() => makeStyles(theme), [theme]);

  const [other, setOther] = useState<Other | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const listRef = useRef<FlatList<Msg>>(null);

  const scrollToBottom = (animated = false) => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated }));
  };

  // -------- Header (otro participante)
  const loadHeader = useCallback(async () => {
    if (!user || !cid) return;

    // 1) RPC
    const { data, error } = await supabase.rpc('chat_header', { p_chat_id: cid });
    if (!error && data && data.length > 0) {
      const r = data[0];
      setOther({
        id: r.other_id,
        name: r.name,
        last_name: r.last_name,
        email: r.email,
        avatar_url: r.avatar_url,
      });
      return;
    }

    // 2) Fallback SELECT
    const { data: rows, error: e2 } = await supabase
      .from('chat_participants')
      .select('user_id, profiles!inner(id, name, last_name, email, avatar_url)')
      .eq('chat_id', cid);

    if (!e2 && rows) {
      const otherRow = (rows as any[]).find((r) => r.user_id !== user.id);
      if (otherRow?.profiles) {
        setOther({
          id: otherRow.profiles.id,
          name: otherRow.profiles.name,
          last_name: otherRow.profiles.last_name,
          email: otherRow.profiles.email,
          avatar_url: otherRow.profiles.avatar_url,
        });
      }
    }
  }, [user, cid]);

  // -------- Histórico
 

  useEffect(() => {
    loadHeader();
    loadMessages();
  }, [loadHeader, loadMessages]);

  // -------- Realtime (nuevos mensajes)
  useEffect(() => {
    // ✅ Espera a tener user y cid antes de suscribirte
    if (!cid || !user) return;

    const channel = supabase
      .channel(`chat:${cid}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${cid}` },
        (payload) => {
          console.log('[RT] new message', payload.new); // LOG
          const incoming = payload.new as Msg;
          setMsgs((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev; // evita duplicados
            return [...prev, incoming];
          });
          scrollToBottom(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [cid, user]); // incluye user

  // -------- Enviar (UI optimista + replace con id real)
  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || !user || !cid) return;

    // 1) Optimista
    const tempId = `temp-${Date.now()}`;
    const optimistic: Msg = {
      id: tempId,
      chat_id: cid,
      sender_id: user.id,
      content: text,
      created_at: new Date().toISOString(),
      pending: true,
    };
    setMsgs((prev) => [...prev, optimistic]);
    setInput('');
    scrollToBottom(true);

    // 2) Server
    const { data, error } = await supabase.rpc('send_message', {
      p_chat_id: cid,
      p_content: text,
    });

    if (error) {
      setMsgs((prev) => prev.filter((m) => m.id !== tempId));
      Alert.alert('No se pudo enviar', error.message);
      return;
    }

    // 3) Reemplaza temp por id real
    const newId = String(data);
    setMsgs((prev) => prev.map((m) => (m.id === tempId ? { ...m, id: newId, pending: false } : m)));
  }, [input, user, cid]);

  const me = user?.id;

  const renderItem = ({ item }: { item: Msg }) => {
    const mine = item.sender_id === me;
    const bubbleTextColor = mine ? '#fff' : theme.text;
    const timeColor = mine ? 'rgba(255,255,255,0.8)' : theme.subtext;
    const opacity = item.pending ? 0.7 : 1;

    return (
      <View style={[s.bubble, mine ? s.mine : s.theirs, { opacity }]}>
        <Text style={[s.bubbleText, { color: bubbleTextColor }]}>{item.content}</Text>
        <Text style={[s.bubbleTime, { color: timeColor }]}>
          {new Date(item.created_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  const headerTitle =
    other?.name ? `${other.name}${other.last_name ? ' ' + other.last_name : ''}` : other?.email ?? 'Chat';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Header */}
      <View style={s.header}>
        <Pressable
          onPress={() => router.replace('/main/chat')}   // <-- vuelve explícitamente a la lista
          style={s.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color={theme.text} />
        </Pressable>

        {other?.avatar_url ? (
          <Image source={{ uri: other.avatar_url }} style={s.headerAvatar} />
        ) : (
          <View style={[s.headerAvatar, { backgroundColor: theme.primary, alignItems: 'center', justifyContent: 'center' }]}>
            <MaterialCommunityIcons name="account" size={18} color="#fff" />
          </View>
        )}

        <Text style={s.headerTitle} numberOfLines={1}>{headerTitle}</Text>
        <View style={{ width: 28 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={msgs}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 12 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          onContentSizeChange={() => scrollToBottom(false)}
          ListEmptyComponent={
            <View style={s.empty}>
              <MaterialCommunityIcons name="message-outline" size={22} color={theme.subtext} />
              <Text style={{ color: theme.subtext }}>Aún no hay mensajes</Text>
            </View>
          }

          refreshing={refreshing}     // <--- NUEVO
          onRefresh={onRefresh}

        />

        <View style={s.inputRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Escribe un mensaje"
            placeholderTextColor={theme.subtext}
            style={s.input}
          />
          <Pressable style={s.sendBtn} onPress={send}>
            <Ionicons name="send" size={18} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(theme: any) {
  const theirsBg = theme.isDark ? 'rgba(255,255,255,0.08)' : '#F3F4F6';
  const mineBg = theme.primary;

  return StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderColor: theme.divider,
      backgroundColor: theme.card,
    },
    backBtn: { padding: 4, borderRadius: 8 },
    headerAvatar: { width: 28, height: 28, borderRadius: 14 },
    headerTitle: { color: theme.text, fontWeight: '800', flex: 1 },

    empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24, gap: 6 },

    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 10,
      borderTopWidth: 1,
      borderColor: theme.divider,
      backgroundColor: theme.card,
    },
    input: {
      flex: 1,
      backgroundColor: theme.isDark ? theme.card : '#F9FAFB',
      color: theme.text,
      borderWidth: 1,
      borderColor: theme.divider,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    sendBtn: { backgroundColor: theme.primary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },

    bubble: { maxWidth: '80%', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10 },
    mine: { alignSelf: 'flex-end', backgroundColor: mineBg },
    theirs: { alignSelf: 'flex-start', backgroundColor: theirsBg },
    bubbleText: { fontSize: 15 },
    bubbleTime: { opacity: 0.7, fontSize: 11, marginTop: 2, textAlign: 'right' },
  });
}
