// app/(auth)/register.tsx
import React, { useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';

// ---- helpers de formateo/validación de fecha ----
function maskDMY(input: string) {
  // deja solo dígitos
  const digits = input.replace(/\D/g, '').slice(0, 8);
  const parts = [];
  if (digits.length <= 2) parts.push(digits);
  else if (digits.length <= 4) parts.push(digits.slice(0, 2), digits.slice(2));
  else parts.push(digits.slice(0, 2), digits.slice(2, 4), digits.slice(4));
  return parts.join('/');
}

function dmyToISO(dmy: string) {
  // dmy: "DD/MM/AAAA" -> "YYYY-MM-DD"
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dmy);
  if (!m) return null;
  const dd = Number(m[1]), mm = Number(m[2]), yyyy = Number(m[3]);
  // validación básica
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  // meses con 30 días y febrero básico (sin bisiesto estricto para no complicar)
  const maxByMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (dd > maxByMonth[mm - 1]) return null;
  return `${yyyy.toString().padStart(4, '0')}-${mm.toString().padStart(2, '0')}-${dd
    .toString()
    .padStart(2, '0')}`;
}

export default function RegisterScreen() {
  const { register } = useAuth();
  const router = useRouter();

  // Estado local
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | ''>('');
  const [dobMask, setDobMask] = useState(''); // "DD/MM/AAAA"
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!email || !password) {
      Alert.alert('Campos requeridos', 'Correo y contraseña son obligatorios');
      return;
    }

    let birth_date: string | undefined = undefined;
    if (dobMask) {
      const iso = dmyToISO(dobMask);
      if (!iso) {
        Alert.alert('Fecha inválida', 'Usa el formato DD/MM/AAAA, por ejemplo 20/05/2000');
        return;
      }
      birth_date = iso; // YYYY-MM-DD
    }

    setLoading(true);
    try {
      await register({
        email,
        password,
        name,
        last_name: lastName,
        gender: gender || undefined,
        birth_date, // puede ir undefined si no se llenó
      });

      Alert.alert(
        'Cuenta creada',
        'Si tu proyecto requiere confirmación por correo, revisa tu bandeja de entrada.'
      );
      router.replace('/(auth)/login');
    } catch (err: any) {
      console.error(err);
      Alert.alert('Error', err?.message ?? 'Error al registrarse');
    } finally {
      setLoading(false);
    }
  }

  // UI de radio buttons simples para género (sin dependencias)
  function GenderOption({
    value,
    label,
  }: {
    value: 'male' | 'female' | 'other';
    label: string;
  }) {
    const selected = gender === value;
    return (
      <Pressable
        onPress={() => setGender(value)}
        style={[
          styles.genderItem,
          selected && styles.genderItemSelected,
        ]}
      >
        <Text style={[styles.genderText, selected && styles.genderTextSelected]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Text style={styles.title}>Crear cuenta</Text>

          <Text>Email</Text>
          <TextInput
            style={styles.input}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <Text>Contraseña</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <Text>Nombre</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} />

          <Text>Apellido</Text>
          <TextInput style={styles.input} value={lastName} onChangeText={setLastName} />

          <Text>Fecha de nacimiento (DD/MM/AAAA)</Text>
          <TextInput
            style={styles.input}
            placeholder="__/__/____"
            keyboardType="number-pad"
            value={dobMask}
            onChangeText={(txt) => setDobMask(maskDMY(txt))}
            maxLength={10} // 10 con las barras
          />

          <Text>Género</Text>
          <View style={styles.genderGroup}>
            <GenderOption value="male" label="Hombre" />
            <GenderOption value="female" label="Mujer" />
            <GenderOption value="other" label="Otro" />
          </View>

          <Pressable
            style={[styles.btn, loading && { opacity: 0.7 }]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.btnText}>{loading ? 'Creando...' : 'Crear cuenta'}</Text>
          </Pressable>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '600', marginBottom: 16, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginBottom: 12 },
  btn: { backgroundColor: '#111', padding: 12, borderRadius: 8, marginTop: 4 },
  btnText: { color: 'white', textAlign: 'center', fontWeight: '600' },
  genderGroup: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  genderItem: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#bbb',
    borderRadius: 8,
  },
  genderItemSelected: {
    backgroundColor: '#111',
    borderColor: '#111',
  },
  genderText: { color: '#111' },
  genderTextSelected: { color: 'white', fontWeight: '600' },
});
