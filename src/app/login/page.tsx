'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useApp } from '@/components/AppProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SmartAuth, translateAuthError } from '@/lib/auth';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loadingAuth, showToast } = useApp();

  const rawRedirect = searchParams.get('redirect') || '/dashboard';
  const redirect = rawRedirect.startsWith('/') ? rawRedirect : `/${rawRedirect.replace(/\.html$/, '')}`;

  const [registerMode, setRegisterMode] = useState(searchParams.get('mode') === 'register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState<{
    message: string;
    type: 'error' | 'success';
    suggestRegister?: boolean;
    suggestLogin?: boolean;
  } | null>(null);

  useEffect(() => {
    setRegisterMode(searchParams.get('mode') === 'register');
  }, [searchParams]);

  useEffect(() => {
    if (!loadingAuth && user) {
      router.replace(redirect);
    }
  }, [loadingAuth, user, router, redirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlert(null);

    if (!email.trim()) {
      setAlert({ message: 'Escribe tu correo para continuar.', type: 'error' });
      return;
    }
    if (!SmartAuth.isValidEmail(email)) {
      setAlert({ message: 'Ese correo no es válido. Escribe uno como nombre@dominio.com', type: 'error' });
      return;
    }
    if (!password) {
      setAlert({ message: 'Escribe tu contraseña para continuar.', type: 'error' });
      return;
    }

    setSubmitting(true);
    try {
      if (registerMode) {
        const data = await SmartAuth.signUp(email, password, username.trim());
        if (data?.session) {
          showToast('¡Cuenta creada! Entrando…');
          router.replace(redirect);
        } else {
          setAlert({
            message:
              'Cuenta creada. Si no entras con tu contraseña, confirma tu correo o desactiva "Confirm email" en Supabase.',
            type: 'success',
          });
        }
      } else {
        const data = await SmartAuth.signIn(email, password);
        if (!data?.session) throw new Error('No se pudo iniciar sesión');
        showToast('¡Bienvenido!');
        router.replace(redirect);
      }
    } catch (err) {
      const message = translateAuthError(err);
      if (/ya está registrado/i.test(message) && registerMode) {
        setRegisterMode(false);
        setAlert({ message, type: 'error', suggestLogin: true });
      } else {
        setAlert({ message, type: 'error', suggestRegister: /no existe/i.test(message) && !registerMode });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setAlert(null);
    try {
      await SmartAuth.signInWithGoogle();
    } catch (err) {
      setAlert({ message: translateAuthError(err), type: 'error' });
    }
  };

  const handleForgotPassword = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setAlert({ message: 'Escribe tu correo primero.', type: 'error' });
      return;
    }
    if (!SmartAuth.isValidEmail(email)) {
      setAlert({ message: 'Ese correo no es válido. Escribe uno como nombre@dominio.com', type: 'error' });
      return;
    }
    try {
      const exists = await SmartAuth.emailExists(email);
      if (exists === false) {
        setAlert({
          message: 'Este correo no existe. Verifica que esté bien escrito o crea una cuenta gratis.',
          type: 'error',
          suggestRegister: true,
        });
        return;
      }
      await SmartAuth.resetPassword(email);
      setAlert({
        message: 'Te enviamos un enlace para restablecer la contraseña.',
        type: 'success',
      });
    } catch (err) {
      setAlert({ message: translateAuthError(err), type: 'error' });
    }
  };

  return (
    <div className="login-page" data-page="login">
      <div className="login-panel login-panel--form">
        <Link href="/" className="navbar__brand login-brand">
          <span className="navbar__logo">SA</span> Smart Aula
        </Link>

        {alert && (
          <div className={`auth-alert auth-alert--${alert.type} is-visible`}>
            {alert.message}{' '}
            {alert.suggestRegister && (
              <button
                type="button"
                className="link"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                onClick={() => {
                  setRegisterMode(true);
                  setAlert(null);
                }}
              >
                Crear cuenta
              </button>
            )}
            {alert.suggestLogin && (
              <button
                type="button"
                className="link"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                onClick={() => {
                  setRegisterMode(false);
                  setAlert(null);
                }}
              >
                Iniciar sesión
              </button>
            )}
          </div>
        )}

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="login-form__header">
            <h1>{registerMode ? 'Crear cuenta' : 'Bienvenido de nuevo'}</h1>
            <p className="text-secondary">
              {registerMode
                ? 'Únete a Smart Aula — es gratis'
                : 'Inicia sesión para subir y guardar PDFs'}
            </p>
          </div>

          <button type="button" className="btn btn--google" onClick={handleGoogle}>
            <span className="btn__icon btn__icon--google" aria-hidden="true">
              <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" role="img">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            </span>
            Continuar con Google
          </button>

          <div className="divider">o con correo</div>

          {registerMode && (
            <div className="input-group">
              <label className="input-label" htmlFor="username">
                Usuario
              </label>
              <input
                type="text"
                id="username"
                name="username"
                className="input"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
          )}

          <div className="input-group">
            <label className="input-label" htmlFor="email">
              Correo
            </label>
            <input
              type="email"
              id="email"
              name="email"
              className="input"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="password">
              Contraseña
            </label>
            <input
              type="password"
              id="password"
              name="password"
              className="input"
              required
              minLength={6}
              autoComplete={registerMode ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <p className="text-sm text-right">
            <a href="#" className="link" onClick={handleForgotPassword}>
              ¿Olvidaste tu contraseña?
            </a>
          </p>

          <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={submitting}>
            {submitting ? 'Procesando...' : registerMode ? 'Registrarse' : 'Entrar'}
          </button>

          <p className="text-muted text-sm text-center">
            {registerMode ? (
              <>
                ¿Ya tienes cuenta?{' '}
                <button
                  type="button"
                  className="link"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  onClick={() => {
                    setRegisterMode(false);
                    setAlert(null);
                  }}
                >
                  Iniciar sesión
                </button>
              </>
            ) : (
              <>
                ¿No tienes cuenta?{' '}
                <button
                  type="button"
                  className="link"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                  onClick={() => {
                    setRegisterMode(true);
                    setAlert(null);
                  }}
                >
                  Crear cuenta
                </button>
              </>
            )}
          </p>

          <p className="text-muted text-sm text-center mt-md">
            <Link href="/dashboard" className="link">
              Continuar sin cuenta → Explorar gratis
            </Link>
          </p>
        </form>
      </div>

      <div className="login-panel login-panel--visual">
        <div className="login-visual__content">
          <h2>Educación abierta para todos</h2>
          <p>Lee PDFs gratis. Solo necesitas cuenta para subir y guardar favoritos.</p>
        </div>
      </div>

      <ThemeToggle variant="floating" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="empty-state"><p>Cargando...</p></div>}>
      <LoginContent />
    </Suspense>
  );
}
