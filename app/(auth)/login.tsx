// app/(auth)/login.tsx
import React, { useState } from 'react';
import {
  Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, TouchableWithoutFeedback, View
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [secure, setSecure] = useState(true);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const router = useRouter();

  const handleLogin = async () => {
    try {
      if (!email || !password) {
        Alert.alert('Completa email y contraseña');
        return;
      }
      setLoading(true);
      await login(email.trim(), password); // valida contra Supabase
      router.replace('/main/home'); // por si la guardia no ha redirigido aún
    } catch (e: any) {
      Alert.alert('No pudimos iniciar sesión', e?.message ?? 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.card}>
            <Text style={styles.title}>Iniciar sesión</Text>
            <Text style={styles.subtitle}>Ingresa tus credenciales.</Text>

            <Text style={styles.label}>Correo</Text>
            <TextInput
              style={styles.input}
              placeholder="tu@email.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              returnKeyType="next"
              textContentType="emailAddress"
            />

            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, styles.inputPassword]}
                placeholder="••••••••"
                secureTextEntry={secure}
                value={password}
                onChangeText={setPassword}
                returnKeyType="done"
                textContentType="password"
                onSubmitEditing={handleLogin}
              />
              <Pressable onPress={() => setSecure(s => !s)} style={styles.eye}>
                <Text style={styles.eyeIcon}>{secure ? '👁' : '🙈'}</Text>
              </Pressable>
            </View>

            <Pressable style={[styles.button, loading && { opacity: 0.7 }]} onPress={handleLogin} disabled={loading}>
              <Text style={styles.buttonText}>{loading ? 'Entrando...' : 'Entrar'}</Text>
            </Pressable>

            <View style={styles.linksRow}>
              <Pressable onPress={() => router.push('/(auth)/register')}>
                <Text style={styles.link}>Crear cuenta</Text>
              </Pressable>
              <Text style={styles.dot}>·</Text>
              <Pressable onPress={() => router.push('/(auth)/reset')}>
                <Text style={styles.link}>¿Olvidaste tu contraseña?</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f3f4f6' },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  card: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#6b7280', textAlign: 'center', marginTop: 6, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 10 },
  input: {
    borderWidth: 1, borderColor: '#97B067', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, marginTop: 6, backgroundColor: 'white',
  },
  passwordRow: { position: 'relative' },
  inputPassword: { paddingRight: 44 },
  eye: { position: 'absolute', right: 10, top: 14, padding: 6, borderRadius: 8 },
  eyeIcon: { fontSize: 16 },
  button: { backgroundColor: '#437057', borderRadius: 10, paddingVertical: 14, alignItems: 'center', marginTop: 18 },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 16 },
  linksRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  link: { color: '#437057', fontWeight: '600' },
  dot: { marginHorizontal: 8, color: '#9ca3af' },
});
