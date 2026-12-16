import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl =
  process.env.CAPACITOR_SERVER_URL || 'https://project-dusky-tau-fxggbi7bhh.vercel.app';

const config: CapacitorConfig = {
  appId: 'com.smartaula.app',
  appName: 'Smart Aula',
  webDir: 'capacitor-web',
  server: {
    url: serverUrl,
    cleartext: false,
    androidScheme: 'https',
    allowNavigation: [
      '*.vercel.app',
      '*.supabase.co',
      'accounts.google.com',
      '*.googleusercontent.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#2563eb',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'LIGHT',
      backgroundColor: '#2563eb',
      overlaysWebView: false,
    },
  },
};

export default config;
