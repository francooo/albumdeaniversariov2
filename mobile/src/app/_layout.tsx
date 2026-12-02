import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Baloo2_600SemiBold } from '@expo-google-fonts/baloo-2';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold } from '@expo-google-fonts/nunito';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { UploadProvider } from '@/contexts/UploadContext';
import { colors, fonts } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Baloo2_600SemiBold, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold });
  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ToastProvider>
          <UploadProvider>
            <StatusBar style="dark" />
            <RootStack />
          </UploadProvider>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) SplashScreen.hideAsync().catch(() => {});
  }, [loading]);

  if (loading) return null;

  const loggedIn = !!user;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.cream },
        headerShadowVisible: false,
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17 },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.cream },
      }}
    >
      <Stack.Protected guard={!loggedIn}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={loggedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="album/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="album/[id]/personalizar" options={{ title: 'Personalizar' }} />
        <Stack.Screen name="livro/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="privacidade" options={{ title: 'Privacidade' }} />
      </Stack.Protected>
      {/* Link público abre com ou sem login */}
      <Stack.Screen name="album/publico/[token]" options={{ headerShown: false }} />
    </Stack>
  );
}
