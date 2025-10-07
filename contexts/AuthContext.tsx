// contexts/AuthContext.tsx
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  PropsWithChildren,
} from 'react';
import { supabase } from '../utils/supabase';
import type { Session, User } from '@supabase/supabase-js';
// 🔧 Nombre EXACTO del bucket de Storage
const AVATAR_BUCKET = 'avatars'; // <- cámbialo si en tu proyecto el bucket tiene otro nombre (p.ej. 'avatar')


/** ---- Tipos ---- **/
export type Profile = {
  id: string;
  email: string | null;
  name: string | null;
  last_name: string | null;
  gender: string | null;
  birth_date: string | null; // YYYY-MM-DD
  points: number;            // saldo
  dark_mode: boolean;
  created_at?: string;
  updated_at?: string;
  avatar_url?: string | null;
  role?: 'CLIENT' | 'ADMIN';
};

type RegisterPayload = {
  email: string;
  password: string;
  name?: string;
  last_name?: string;
  gender?: string;
  birth_date?: string; // YYYY-MM-DD
  dark_mode?: boolean; // <-- agregamos dark_mode
  role?: 'CLIENT' | 'ADMIN';
};

type UpdateProfilePayload = {
  name?: string;
  last_name?: string;
  gender?: string;
  birth_date?: string;
};

type AuthContextType = {
  user: User | null;
  session: Session | null;
  initializing: boolean;

  profile: Profile | null;
  refreshProfile: () => Promise<Profile>;

  register: (payload: RegisterPayload) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  getProfile: () => Promise<Profile>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<Profile>;
  deposit: (amount: number, opts?: WalletOptions) => Promise<Profile>;
  withdraw: (amount: number, opts?: WalletOptions) => Promise<Profile>;
  setDarkMode: (enabled: boolean) => Promise<Profile>; 
  uploadAvatar: (localUri: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type WalletOptions = {
  source?: string;            // 'PROFILE' | 'COIN_FLIP' | 'SPORTS_BET' | ...
  refId?: string | null;
  meta?: Record<string, any>;
  idempotencyKey?: string | null;
  kind?: 'DEPOSIT' | 'REFUND' | 'WITHDRAW' | 'GAME' | 'BET';
};

/** ---- Helper: garantiza que exista/actualiza la fila de profiles tras login/registro ---- **/
async function upsertProfileFromUser(
  u: User,
  extra?: Omit<RegisterPayload, 'email' | 'password'>
) {
  const md = (u.user_metadata ?? {}) as any;
  const name = extra?.name ?? md.name ?? null;
  const last_name = extra?.last_name ?? md.last_name ?? null;
  const gender = extra?.gender ?? md.gender ?? null;
  const birth_date = extra?.birth_date ?? md.birth_date ?? null;
  const role = (extra?.role as 'CLIENT' | 'ADMIN' | undefined) ?? (md.role as 'CLIENT' | 'ADMIN' | undefined) ?? undefined;

  const row: any = {
    id: u.id,
    email: u.email,
    name,
    last_name,
    gender,
    birth_date,
  };
  if (role !== undefined) {
    row.role = role;
  }

  const { error } = await supabase.from('profiles').upsert(row, { onConflict: 'id' });
  if (error) console.log('[profiles upsert] error:', error);
}



/** ---- Provider ---- **/
export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;

      setSession(session ?? null);
      setUser(session?.user ?? null);
      setInitializing(false);

      if (session?.user) {
        const p = await fetchProfile(session.user.id);
        setProfile(p);
      }
    })();

    const { data: sub } = supabase.auth.onAuthStateChange(async (event, sess) => {
      setSession(sess ?? null);
      setUser(sess?.user ?? null);

      if (event === 'SIGNED_IN' && sess?.user) {
        await upsertProfileFromUser(sess.user);
        const p = await fetchProfile(sess.user.id);
        setProfile(p);
      }
      if (event === 'SIGNED_OUT') {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  /** --- util local: leer profile por id --- */
  const fetchProfile = useCallback(async (uid: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .single();
    if (error) throw error;
    // normaliza points a number
    const points = Number((data as any).points ?? 0);
    const dark_mode = Boolean((data as any).dark_mode ?? false); // <-- normalizacion de dark_mode
    return { ...data, points, dark_mode } as Profile;
  }, []);

  /** --- API pública --- */
  const refreshProfile = useCallback(async () => {
    if (!user) throw new Error('No hay usuario autenticado');
    const p = await fetchProfile(user.id);
    setProfile(p);
    return p;
  }, [user, fetchProfile]);

  const register = useCallback(async (payload: RegisterPayload) => {
    const { email, password, name, last_name, gender, birth_date, role } = payload;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name, last_name, gender, birth_date, role } },
    });
    if (error) throw error;
    if (data.user) {
      await upsertProfileFromUser(data.user, { name, last_name, gender, birth_date, role });
      const p = await fetchProfile(data.user.id);
      setProfile(p);
    }
  }, [fetchProfile]);

  const login = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user) {
      await upsertProfileFromUser(data.user);
      const p = await fetchProfile(data.user.id);
      setProfile(p);
    }
  }, [fetchProfile]);

  const logout = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const getProfile = useCallback(async () => {
    if (!user) throw new Error('No hay usuario autenticado');
    return await refreshProfile();
  }, [user, refreshProfile]);

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    if (!user) throw new Error('No hay usuario autenticado');

    const { error: mdErr } = await supabase.auth.updateUser({ data: payload });
    if (mdErr) throw mdErr;

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;

    const updated = { 
      ...data, 
      points: Number((data as any).points ?? 0),
      dark_mode: Boolean((data as any).dark_mode ?? false),
    } as Profile;
    setProfile(updated);
    return updated;
  }, [user]);

 // deposit: ahora usa RPC atómico
  const deposit = useCallback(async (amount: number, opts: WalletOptions = {}) => {
    if (!user) throw new Error('No hay usuario autenticado');
    if (!(Number.isFinite(amount) && amount > 0)) throw new Error('Monto inválido');

    const {
      source = 'PROFILE',
      refId = null,
      meta = {},
      idempotencyKey = null,
      kind = 'DEPOSIT', // válido para direction IN
    } = opts;

    const { data, error } = await supabase.rpc('wallet_deposit', {
      p_amount: amount,
      p_source: source,
      p_ref_id: refId,
      p_meta: meta,
      p_idempotency_key: idempotencyKey,
      p_kind: kind, // <-- requiere que en SQL ya tengas la versión con p_kind
    });
    if (error) throw error;

    const updated = {
      ...data,
      points: Number((data as any)?.points ?? 0),
      dark_mode: Boolean((data as any)?.dark_mode ?? false),
    } as Profile;
    setProfile(updated);
    return updated;
  }, [user, supabase]);


  // withdraw: ahora usa RPC atómico
  const withdraw = useCallback(async (amount: number, opts: WalletOptions = {}) => {
    if (!user) throw new Error('No hay usuario autenticado');
    if (!(Number.isFinite(amount) && amount > 0)) throw new Error('Monto inválido');

    const {
      source = 'PROFILE',
      refId = null,
      meta = {},
      idempotencyKey = null,
      kind = 'WITHDRAW', // válido para direction OUT
    } = opts;

    const { data, error } = await supabase.rpc('wallet_withdraw', {
      p_amount: amount,
      p_source: source,
      p_ref_id: refId,
      p_meta: meta,
      p_idempotency_key: idempotencyKey,
      p_kind: kind, // <-- requiere que en SQL ya tengas la versión con p_kind
    });
    if (error) throw error;

    const updated = {
      ...data,
      points: Number((data as any)?.points ?? 0),
      dark_mode: Boolean((data as any)?.dark_mode ?? false),
    } as Profile;
    setProfile(updated);
    return updated;
  }, [user, supabase]);


  //------ MODO OSCURO ------//

  const setDarkMode = useCallback(async (enabled: boolean) => {
    if (!user) throw new Error('No hay usuario autenticado');

    // (Opcional) mantén metadata de auth consistente
    const { error: mdErr } = await supabase.auth.updateUser({ data: { dark_mode: enabled } });
    if (mdErr) throw mdErr;

    const { data, error } = await supabase
      .from('profiles')
      .update({ dark_mode: enabled })
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;

    const updated = {
      ...data,
      points: Number((data as any).points ?? 0),
      dark_mode: Boolean((data as any).dark_mode ?? false),
    } as Profile;

    setProfile(updated);
    return updated;
  }, [user]);

  //------ CAMARA ------//

  const uploadAvatar = useCallback(async (localUri: string) => {
  if (!user) throw new Error('No hay usuario autenticado');

  try {
    // 1) Descargar el archivo local y convertir a bytes
    const resp = await fetch(localUri);
    const ab = await resp.arrayBuffer();
    const bytes = new Uint8Array(ab);

    // 2) Determinar extensión y contentType seguros
    const extFromUri = localUri.split('?')[0].split('.').pop()?.toLowerCase();
    const ext = extFromUri && extFromUri.length <= 5 ? extFromUri : 'jpg';
    const contentType =
      ext === 'png' ? 'image/png'
      : ext === 'webp' ? 'image/webp'
      : 'image/jpeg'; // default seguro

    // 3) Ruta única por usuario
    const path = `${user.id}/${Date.now()}.${ext}`;
    console.log('[avatar] upload path:', path, 'ctype:', contentType);

    // 4) SUBIR a Storage
    const { data: up, error: upErr } = await supabase.storage
  .from(AVATAR_BUCKET)
  .upload(path, bytes, { contentType, cacheControl: '3600', upsert: true });

if (upErr) {
  console.log('[avatar] upload error:', upErr);
  throw upErr;
}
console.log('[avatar] upload OK:', up?.path);

// 5) Intentar URL pública (si bucket es público)
let finalUrl: string | null = null;
const { data: pub } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(up!.path);
if (pub?.publicUrl) {
  finalUrl = pub.publicUrl;
  console.log('[avatar] publicUrl:', finalUrl);
}

// 5.b Fallback si el bucket NO es público: crear signed URL (1 año)
if (!finalUrl) {
  const { data: signed, error: signErr } = await supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(up!.path, 60 * 60 * 24 * 365); // 1 año
  if (signErr) {
    console.log('[avatar] signedUrl error:', signErr);
    throw new Error('No se pudo generar una URL para el avatar (pública ni firmada).');
  }
  finalUrl = signed.signedUrl;
  console.log('[avatar] signedUrl:', finalUrl);
}

// 6) Guardar URL en la tabla profiles
const { data, error } = await supabase
  .from('profiles')
  .update({ avatar_url: finalUrl })
  .eq('id', user.id)
  .select()
  .single();

if (error) {
  console.log('[avatar] update profile error:', error);
  throw error;
}

const updated = {
  ...data,
  points: Number((data as any).points ?? 0),
  dark_mode: Boolean((data as any).dark_mode ?? false),
} as Profile;

setProfile(updated);
console.log('[avatar] profile updated with URL');

  } catch (e) {
    console.log('[avatar] fatal error:', e);
    throw e;
  }
}, [user]);


  //------ FIN CAMARA ------//


  const value = useMemo(
    () => ({
      user,
      session,
      initializing,

      profile,
      refreshProfile,

      register,
      login,
      logout,
      getProfile,
      updateProfile,

      deposit,
      withdraw,
      setDarkMode,


      uploadAvatar,
    }),
    [
      user, session, initializing,
      profile, refreshProfile,
      register, login, logout, getProfile, updateProfile,
      deposit, withdraw, setDarkMode, uploadAvatar
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
