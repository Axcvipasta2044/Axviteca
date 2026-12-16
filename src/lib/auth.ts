import { SmartDB } from './supabase';

export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(normalizeEmail(email));
}

export async function emailExists(email: string): Promise<boolean | null> {
  try {
    const { data, error } = await SmartDB.getClient()
      .from('users')
      .select('id')
      .ilike('email', normalizeEmail(email))
      .limit(1);
    if (error) return null;
    return Array.isArray(data) ? data.length > 0 : Boolean(data);
  } catch {
    return null;
  }
}

export function translateAuthError(err: { message?: string } | Error | unknown): string {
  const msg = String((err as { message?: string })?.message || '').toLowerCase();
  if (msg.includes('email not confirmed') || msg.includes('not confirmed')) {
    return 'Debes confirmar tu correo antes de entrar. Revisa tu bandeja o desactiva "Confirm email" en Supabase → Authentication → Providers → Email.';
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid')) {
    return 'Correo o contraseña incorrectos. Si acabas de registrarte, confirma tu email primero. Usa el mismo correo que al registrarte.';
  }
  if (msg.includes('user already registered')) {
    return 'Este correo ya está registrado. Inicia sesión en lugar de crear otra cuenta.';
  }
  return (err as { message?: string })?.message || 'Error de autenticación';
}

export const SmartAuth = {
  normalizeEmail,
  isValidEmail,
  emailExists,
  translateAuthError,

  async getSession() {
    const { data } = await SmartDB.getClient().auth.getSession();
    return data?.session ?? null;
  },

  async getUser() {
    const {
      data: { user },
      error,
    } = await SmartDB.getClient().auth.getUser();
    if (error || !user) return null;
    return user;
  },

  async signIn(email: string, password: string) {
    const clean = normalizeEmail(email);
    if (!clean) throw new Error('Escribe tu correo para entrar.');
    if (!isValidEmail(clean)) {
      throw new Error('Ese correo no es válido. Escribe uno como nombre@dominio.com');
    }

    const { data, error } = await SmartDB.getClient().auth.signInWithPassword({
      email: clean,
      password,
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      const isBadCredentials =
        msg.includes('invalid login credentials') || msg.includes('invalid') || msg.includes('user not found');
      if (isBadCredentials) {
        const exists = await emailExists(clean);
        if (exists === false) {
          throw new Error(
            'Este correo no existe. Verifica que esté bien escrito, confirma tu correo si acabas de registrarte, o crea una cuenta gratis.'
          );
        }
        if (exists === true) {
          throw new Error('El correo existe, pero la contraseña es incorrecta. Inténtalo de nuevo o restablécela.');
        }
      }
      if (msg.includes('user not found')) {
        throw new Error('Este correo no existe. Verifica que esté bien escrito o crea una cuenta gratis.');
      }
      throw new Error(translateAuthError(error));
    }
    if (data?.user) await SmartDB.ensureUserProfile(data.user);
    return data;
  },

  async signUp(email: string, password: string, username?: string) {
    const clean = normalizeEmail(email);
    if (!clean) throw new Error('Escribe tu correo para crear la cuenta.');
    if (!isValidEmail(clean)) {
      throw new Error('Ese correo no es válido. Escribe uno como nombre@dominio.com');
    }
    const alreadyExists = await emailExists(clean);
    if (alreadyExists === true) {
      throw new Error('Este correo ya está registrado. Inicia sesión en lugar de crear otra cuenta.');
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { data, error } = await SmartDB.getClient().auth.signUp({
      email: clean,
      password,
      options: {
        data: { username: username || clean.split('@')[0] },
        emailRedirectTo: `${origin}/login`,
      },
    });
    if (error) throw new Error(translateAuthError(error));
    if (data?.user) await SmartDB.ensureUserProfile(data.user);
    return data;
  },

  async signInWithGoogle() {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { data, error } = await SmartDB.getClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${origin}/dashboard` },
    });
    if (error) throw error;
    return data;
  },

  async resetPassword(email: string) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const { error } = await SmartDB.getClient().auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: `${origin}/login`,
    });
    if (error) throw error;
  },

  async signOut() {
    await SmartDB.getClient().auth.signOut();
  },
};
