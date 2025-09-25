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
};

type RegisterPayload = {
  email: string;
  password: string;
  name?: string;
  last_name?: string;
  gender?: string;
  birth_date?: string; // YYYY-MM-DD
  dark_mode?: boolean; // <-- agregamos dark_mode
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

  deposit: (amount: number) => Promise<Profile>;
  withdraw: (amount: number) => Promise<Profile>;
  setDarkMode: (enabled: boolean) => Promise<Profile>; 
  uploadAvatar: (localUri: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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

  // Nota: points tiene DEFAULT 0 en la BD, no lo enviamos.
  const { error } = await supabase
    .from('profiles')
    .upsert(
      {
        id: u.id,
        email: u.email,
        name,
        last_name,
        gender,
        birth_date,
      },
      { onConflict: 'id' }
    );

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
    const { email, password, name, last_name, gender, birth_date } = payload;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name, last_name, gender, birth_date } },
    });
    if (error) throw error;
    if (data.user) {
      await upsertProfileFromUser(data.user, { name, last_name, gender, birth_date });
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

  /** --- Movimientos de saldo --- */
  const deposit = useCallback(async (amount: number) => {
    if (!user) throw new Error('No hay usuario autenticado');
    if (!(Number.isFinite(amount) && amount > 0)) {
      throw new Error('El monto debe ser un número mayor que 0.');
    }

    // 1) leer saldo actual
    const current = await fetchProfile(user.id);
    const newPoints = Number((current.points ?? 0) + amount);

    // 2) persistir
    const { data, error } = await supabase
      .from('profiles')
      .update({ points: newPoints })
      .eq('id', user.id)
      .select()
      .single();

    if (error) throw error;

    const updated = { ...data, 
      points: Number((data as any).points ?? 0),
      dark_mode: Boolean((data as any).dark_mode ?? false), 
    } as Profile;
    setProfile(updated);
    return updated;
  }, [user, fetchProfile]);

  const withdraw = useCallback(async (amount: number) => {
    if (!user) throw new Error('No hay usuario autenticado');
    if (!(Number.isFinite(amount) && amount > 0)) {
      throw new Error('El monto debe ser un número mayor que 0.');
    }

    // 1) leer saldo actual
    const current = await fetchProfile(user.id);
    if (amount > current.points) {
      throw new Error('Saldo insuficiente.');
    }
    const newPoints = Number(current.points - amount);

    // 2) persistir
    const { data, error } = await supabase
      .from('profiles')
      .update({ points: newPoints })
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
  }, [user, fetchProfile]);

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

  const resp = await fetch(localUri);
  const blob = await resp.blob();

  const ext = (blob.type?.split('/')[1] || 'jpg').split(';')[0];
  const path = `${user.id}/${Date.now()}.${ext}`;

  const { data: up, error: upErr } = await supabase.storage
    .from('avatars')
    .upload(path, blob, {
      contentType: blob.type || 'image/jpeg',
      cacheControl: '3600',
      upsert: true,
    });
  if (upErr) throw upErr;

  const { data: pub } = supabase.storage.from('avatars').getPublicUrl(up.path);
  const publicUrl = pub?.publicUrl ?? null;

  const { data, error } = await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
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
