// utils/supabase.ts
import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import 'react-native-url-polyfill/auto';


function readEnv(name: string): string | undefined {
  return (
    process.env[name] ??
    (Constants?.expoConfig?.extra?.[name] as string | undefined) ??
    (Constants?.manifest?.extra?.[name] as string | undefined)
  );
}

const supabaseUrl = readEnv('EXPO_PUBLIC_SUPABASE_URL');

const supabaseAnonKey = readEnv('EXPO_PUBLIC_SUPABASE_API_KEY');

if (!supabaseUrl) throw new Error('[Supabase] Falta EXPO_PUBLIC_SUPABASE_URL');
if (!supabaseAnonKey) throw new Error('[Supabase] Falta EXPO_PUBLIC_SUPABASE_ANON_KEY');

if (__DEV__) {
  console.log(`[Supabase] URL OK (${supabaseUrl})  KEY ${supabaseAnonKey.slice(0, 6)}…`);
}

const isWeb = Platform.OS === 'web';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isWeb ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: isWeb,
  },
});
