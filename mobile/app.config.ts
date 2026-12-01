import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuração do app Memórias. Só valores públicos (EXPO_PUBLIC_*) chegam ao app;
 * nenhum segredo (banco, R2, SESSION_SECRET) fica aqui — o app fala só com a API na Vercel.
 */
const IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
// O SDK do Google no iOS exige o Client ID invertido como esquema de URL
const iosUrlScheme = IOS_CLIENT_ID ? `com.googleusercontent.apps.${IOS_CLIENT_ID.replace('.apps.googleusercontent.com', '')}` : undefined;

const BUNDLE_ID = process.env.APP_BUNDLE_ID ?? 'io.memorias.app';
const WEB_HOST = (process.env.EXPO_PUBLIC_WEB_URL ?? 'https://albumdeaniversariov2.vercel.app').replace(/^https?:\/\//, '').replace(/\/$/, '');

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Memórias',
  slug: 'memorias',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/brand-logo.png',
  scheme: 'memorias',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: BUNDLE_ID,
    supportsTablet: true,
    // Links do site (album/publico/...) abrem no app quando o domínio publicar o apple-app-site-association
    associatedDomains: [`applinks:${WEB_HOST}`],
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: BUNDLE_ID,
    adaptiveIcon: { foregroundImage: './assets/images/brand-logo.png', backgroundColor: '#F5EAD8' },
    predictiveBackGestureEnabled: false,
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: WEB_HOST, pathPrefix: '/album/publico' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  web: { output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-font',
    [
      'expo-splash-screen',
      { backgroundColor: '#F5EAD8', image: './assets/images/brand-logo.png', imageWidth: 120 },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'O Memórias usa suas fotos para montar os álbuns que você escolher.',
        cameraPermission: 'O Memórias usa a câmera para você tirar fotos direto para o álbum.',
        microphonePermission: false,
      },
    ],
    // Só entra quando o Client ID do iOS existir (sem ele o build do iOS falharia)
    ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, object]] : ['@react-native-google-signin/google-signin']),
    '@react-native-community/datetimepicker',
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  // Projeto no painel da Expo: https://expo.dev/accounts/francooo/projects/memorias
  owner: 'francooo',
  extra: {
    eas: { projectId: 'c910c650-cc4f-44d4-b757-ca1377306062' },
  },
});
