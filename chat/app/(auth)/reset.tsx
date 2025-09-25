// app/(auth)/reset.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Alert } from 'react-native';
import { supabase } from '../../utils/supabase';

export default function ResetScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const sendReset = async () => {
    try {
      if (!email) {
        Alert.alert('Ingresa tu email');
        return;
      }
      setLoading(true);
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: undefined, // si usas deep link, colócalo aquí
      });
      if (error) throw error;
      Alert.alert('Enlace enviado', 'Revisa tu correo para restablecer la contraseña.');
    } catch (e: any) {
      Alert.alert('No pudimos enviar el enlace', e?.message ?? 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recuperar contraseña</Text>
      <Text style={styles.subtitle}>Te enviaremos un enlace de restablecimiento.</Text>

      <Text style={{ marginTop: 16 }}>Email</Text>
      <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />

      <Pressable onPress={sendReset} style={[styles.btn, loading && { opacity: 0.7 }]} disabled={loading}>
        <Text style={styles.btnText}>{loading ? 'Enviando...' : 'Enviar enlace'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  subtitle: { textAlign: 'center', color: '#6b7280' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginTop: 8 },
  btn: { backgroundColor: '#111', padding: 12, borderRadius: 8, marginTop: 16 },
  btnText: { color: 'white', textAlign: 'center', fontWeight: '600' },
});
