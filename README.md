# Smart Aula — Next.js + Vercel + Android APK

Plataforma de biblioteca virtual gratuita para explorar, leer, subir y organizar PDFs educativos desde la web y desde Android (APK) o iOS (PWA).

- Subida de PDFs.
- Información y descripción del documento.
- Selección de categorías.
- Edición de documentos.
- Eliminación de documentos.
- Control de visibilidad de documentos.

- **Next.js 15 (App Router + TypeScript)**
- **Supabase** (Auth, PostgreSQL, Storage, RLS)
- **PDF.js (`pdfjs-dist`)** — Lector PDF local rápido y responsivo con gestos táctiles
- **Capacitor 7** — Empaquetado como APK de Android conectado a la versión en vivo de Vercel
- **Vercel** — Hosting web y serverless API (`/api/convert`)

## Desarrollo local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Variables de entorno

Copia `.env.example` a `.env.local` y configura tus credenciales de Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
```

> Recuerda agregar tu dominio de Vercel (`https://tu-app.vercel.app/**`) en **Supabase → Authentication → URL Configuration → Redirect URLs** para que el login con Google y recuperación de contraseña funcionen correctamente.

## Despliegue en Vercel

```bash
npx vercel --prod
```

## Generar el APK de Android

El proyecto incluye Capacitor configurado en `capacitor.config.ts` apuntando a la URL en producción de Vercel (así cada actualización en Vercel se refleja automáticamente en el APK sin tener que reinstalarlo).

### Opción 1: Automático en GitHub Actions (recomendado)
Al hacer push a `main`, el workflow `.github/workflows/build-android-apk.yml` compila el APK automáticamente y lo deja listo para descargar en la pestaña **Actions → Artifacts**.

### Opción 2: Compilación local (requiere Android Studio / Android SDK)
```bash
npm run cap:sync
cd android
./gradlew assembleDebug
```
El APK quedará en `android/app/build/outputs/apk/debug/app-debug.apk`.
