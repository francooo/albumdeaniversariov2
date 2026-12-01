import type { ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme';

/** Moldura das telas de entrada: logo no topo e conteúdo rolável. */
export default function AuthShell({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.cream }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <Image source={require('@/assets/images/brand-logo.png')} style={{ width: 40, height: 40, borderRadius: 10 }} />
          <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.ink }}>Memórias</Text>
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function GoogleButton({ children, onPress, loading }: { children: ReactNode; onPress: () => void; loading?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => ({
        height: 54,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: colors.divider,
        backgroundColor: pressed ? colors.sand : colors.paper,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
      })}
    >
      {loading ? <ActivityIndicator color={colors.terra} /> : <Text style={{ fontFamily: fonts.bold, fontSize: 18, color: '#4285F4' }}>G</Text>}
      <Text style={{ fontFamily: fonts.bold, fontSize: 16, color: colors.ink }}>{children}</Text>
    </Pressable>
  );
}

export function OrDivider({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.divider }} />
      <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: colors.muted }}>{children}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.divider }} />
    </View>
  );
}
