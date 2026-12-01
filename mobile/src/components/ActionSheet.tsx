import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Icon, Sheet, type IconName } from './ui';
import { colors, fonts } from '@/theme';

interface Action {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}

/** Lista de ações num painel inferior (substitui os menus e botões de hover da web). */
export function ActionSheet({ open, onClose, title, description, actions, preview }: { open: boolean; onClose: () => void; title: string; description?: string; actions: Action[]; preview?: string | null }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} description={description}>
      {preview ? <Image source={{ uri: preview }} style={{ width: '100%', height: 180, borderRadius: 16 }} contentFit="cover" /> : null}
      <View style={{ gap: 6 }}>
        {actions.map(a => (
          <Pressable
            key={a.label}
            disabled={a.disabled}
            onPress={() => {
              onClose();
              // deixa o painel fechar antes de abrir o próximo
              // (no iOS um Modal só abre depois que o anterior terminou de sair)
              setTimeout(a.onPress, 450);
            }}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!a.disabled }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, height: 52, borderRadius: 16, paddingHorizontal: 16, backgroundColor: pressed ? colors.sand : colors.cream, opacity: a.disabled ? 0.4 : 1 })}
          >
            <Icon name={a.icon} color={a.danger ? colors.terraText : colors.ink} />
            <Text style={{ fontFamily: fonts.semibold, fontSize: 16, color: a.danger ? colors.terraText : colors.ink }}>{a.label}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}
