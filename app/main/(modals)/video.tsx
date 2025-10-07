// app/main/(modals)/video.tsx
import { useEffect, useMemo, useState } from 'react';
import { View, Text, Alert, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy'; // SDK 54 (legacy API)
import { Video, ResizeMode } from 'expo-av';
import { supabase } from '@/utils/supabase';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useWindowDimensions } from 'react-native';


const BUCKET = 'app_media';
const OBJECT_PATH = 'intro/intro.mp4';
const MAX_MB = 30;
const MAX_BYTES = MAX_MB * 1024 * 1024;

export default function VideoModal() {
  const { theme } = useTheme();
  const router = useRouter();
  const { profile } = useAuth();
  const isAdmin = useMemo(() => profile?.role === 'ADMIN', [profile?.role]);

  const { height } = useWindowDimensions();
  const PLAYER_HEIGHT = Math.min(height * 0.5, 520); // ~50% del alto, máx 520px (ajústalo a gusto)


  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [uploading, setUploading] = useState(false);

  // --- Cargar URL firmada del video ---
  const loadSignedUrl = async () => {
    setLoadingUrl(true);
    try {
      const { data, error } = await supabase
        .storage
        .from(BUCKET)
        .createSignedUrl(OBJECT_PATH, 60 * 10); // 10 minutos

      if (error || !data) {
        setSignedUrl(null);
      } else {
        setSignedUrl(data.signedUrl);
      }
    } finally {
      setLoadingUrl(false);
    }
  };

  useEffect(() => { loadSignedUrl(); }, []);

  // --- Seleccionar y subir video ---
  const onPickAndUpload = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['video/*'],
        multiple: false,
        copyToCacheDirectory: true,
      });

      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const uri = asset.uri;

      // Validar tamaño
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists) {
        Alert.alert('Archivo no encontrado', 'Intenta nuevamente.');
        return;
      }
      if ((info.size ?? 0) > MAX_BYTES) {
        Alert.alert('Video demasiado grande', `El video debe ser ≤ ${MAX_MB} MB.`);
        return;
      }

      setUploading(true);

      // ✅ Convertir a bytes (en lugar de usar blob)
      const response = await fetch(uri);
      const arrayBuffer = await response.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);

      // Subir a Supabase
      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(OBJECT_PATH, bytes, {
          contentType: asset.mimeType ?? 'video/mp4',
          upsert: true,
        });

      if (upErr) throw upErr;

      Alert.alert('Éxito', 'El video se actualizó correctamente.');
      await loadSignedUrl();
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'No se pudo subir el video.');
    } finally {
      setUploading(false);
    }
  };

  // --- Header UI ---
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
        <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700' }}>Video</Text>
      </View>

      <Text style={{ color: theme.subtext, paddingHorizontal: 2, paddingBottom: 8 }}>
        {isAdmin ? 'Puedes ver y reemplazar el video.' : 'Puedes ver el video.'}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      {Header}

      <View style={{ flex: 1, padding: 12 }}>
        {loadingUrl ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={theme.primary} />
            <Text style={{ color: theme.subtext, marginTop: 8 }}>Cargando…</Text>
          </View>
        ) : signedUrl ? (
          <View style={{ flex: 1 }}>
            <Video
                source={{ uri: signedUrl }}
                style={{
                    width: '100%',
                    height: PLAYER_HEIGHT,        // 👈 más alto
                    backgroundColor: theme.card,
                    borderRadius: 12,
                    overflow: 'hidden',
                }}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay={false}
                isLooping={false}
                />

          </View>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: theme.subtext, marginBottom: 12 }}>
              {isAdmin ? 'Aún no hay video. Sube uno para comenzar.' : 'No hay video disponible.'}
            </Text>
          </View>
        )}

        {isAdmin && (
          <TouchableOpacity
            disabled={uploading}
            onPress={onPickAndUpload}
            style={{
              marginTop: 16, alignSelf: 'center',
              paddingVertical: 10, paddingHorizontal: 16,
              borderRadius: 10, backgroundColor: theme.primary,
              opacity: uploading ? 0.6 : 1,
            }}
          >
            <Text style={{ color: theme.background, fontWeight: '700' }}>
              {uploading ? 'Subiendo…' : `Cambiar video (≤ ${MAX_MB} MB)`}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}
