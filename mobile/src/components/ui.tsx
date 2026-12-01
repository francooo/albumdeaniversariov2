/** Componentes base do app, equivalentes aos de src/components/ui na web. */
import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { MaterialIcons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '@/theme';
import { themeSwatch } from '@shared/components/book/themes';
import { formatLongDate, toInputDate } from '@shared/lib/format';

export type IconName = ComponentProps<typeof MaterialIcons>['name'];

export function Icon({ name, size = 20, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
  return <MaterialIcons name={name} size={size} color={color} />;
}

/** Os ícones de seção ficam salvos no banco com nomes do Material Symbols (ex.: 'calendar_today'). */
export const SECTION_ICONS: { value: string; label: string }[] = [
  { value: 'calendar_today', label: 'Calendário' },
  { value: 'child_care', label: 'Bebê' },
  { value: 'celebration', label: 'Festa' },
  { value: 'cake', label: 'Bolo' },
  { value: 'flight', label: 'Viagem' },
  { value: 'school', label: 'Escola' },
  { value: 'favorite', label: 'Coração' },
  { value: 'photo_camera', label: 'Câmera' },
  { value: 'star', label: 'Estrela' },
  { value: 'home', label: 'Casa' },
  { value: 'pets', label: 'Animal' },
  { value: 'redeem', label: 'Presente' },
];

export function sectionIconName(name?: string | null): IconName {
  const n = (name ?? '').replace(/_/g, '-');
  return (n && n in MaterialIcons.glyphMap ? n : 'menu-book') as IconName;
}

/* ---------- Texto ---------- */

export function Title({ children, size = 30, style }: { children: ReactNode; size?: number; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.2, color: colors.ink }, style]}>{children}</Text>;
}

export function Body({ children, style, muted, bold, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; bold?: boolean; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: bold ? fonts.bold : fonts.regular, fontSize: 15, lineHeight: 21, color: muted ? colors.muted : colors.ink }, style]}>
      {children}
    </Text>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text style={{ fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.muted }}>{children}</Text>;
}

/* ---------- Botões ---------- */

type Variant = 'primary' | 'outline' | 'soft' | 'ghost' | 'danger';

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  icon,
  fullWidth,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const v = VARIANTS[variant];
  const height = size === 'sm' ? 40 : size === 'lg' ? 54 : 48;
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        styles.button,
        { height, backgroundColor: v.bg, borderColor: v.border, paddingHorizontal: size === 'sm' ? 16 : 22, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        fullWidth && { alignSelf: 'stretch' },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon ? <Icon name={icon} size={18} color={v.fg} /> : null}
      <Text style={{ fontFamily: fonts.bold, fontSize: size === 'sm' ? 14 : 16, color: v.fg }}>{children}</Text>
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.terra, fg: colors.white, border: colors.terra },
  outline: { bg: 'transparent', fg: colors.ink, border: colors.divider },
  soft: { bg: colors.sand, fg: colors.ink, border: colors.sand },
  ghost: { bg: 'transparent', fg: colors.terraText, border: 'transparent' },
  danger: { bg: colors.terraText, fg: colors.white, border: colors.terraText },
};

export function IconButton({ name, onPress, label, color = colors.ink, size = 22, style }: { name: IconName; onPress: () => void; label: string; color?: string; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button" hitSlop={6} style={({ pressed }) => [styles.iconButton, pressed && { backgroundColor: colors.sand }, style]}>
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

export function LinkText({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Text onPress={onPress} accessibilityRole="link" style={{ fontFamily: fonts.bold, color: colors.terraText, fontSize: 15 }}>
      {children}
    </Text>
  );
}

/* ---------- Formulário ---------- */

export function Field({ label, hint, error, children, aside }: { label: string; hint?: string; error?: string | null; children: ReactNode; aside?: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.label}>{label}</Text>
        {aside}
      </View>
      {children}
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Input({ invalid, style, multiline, ...props }: TextInputProps & { invalid?: boolean }) {
  return (
    <TextInput
      placeholderTextColor="#9A8F82"
      multiline={multiline}
      {...props}
      style={[styles.input, multiline && { height: 110, paddingTop: 12, textAlignVertical: 'top' }, invalid && { borderColor: colors.terra }, style]}
    />
  );
}

export function PasswordInput(props: TextInputProps & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <View>
      <Input {...props} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} style={[{ paddingRight: 56 }, props.style]} />
      <Pressable onPress={() => setShow(s => !s)} accessibilityLabel={show ? 'Esconder senha' : 'Mostrar senha'} style={styles.eye} hitSlop={8}>
        <Icon name={show ? 'visibility-off' : 'visibility'} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** Campo de data no formato do banco ('YYYY-MM-DD'); vazio = sem data. */
export function DateInput({ value, onChange, placeholder = 'Escolher data', maximumDate }: { value: string; onChange: (v: string) => void; placeholder?: string; maximumDate?: Date }) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ? new Date(`${value}T12:00:00`) : new Date();
  const apply = (d?: Date) => d && onChange(toInputDate(d));
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: current, mode: 'date', maximumDate, onChange: (e, d) => e.type === 'set' && apply(d) });
    } else {
      setIosOpen(o => !o);
    }
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={open} accessibilityRole="button" style={[styles.input, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
          <Icon name="event" size={18} color={colors.muted} />
          <Text style={{ fontFamily: fonts.regular, fontSize: 16, color: value ? colors.ink : '#9A8F82' }}>{value ? formatLongDate(value) : placeholder}</Text>
        </Pressable>
        {!!value && <IconButton name="close" label="Limpar data" onPress={() => onChange('')} color={colors.muted} />}
      </View>
      {iosOpen && Platform.OS === 'ios' && (
        <DateTimePicker value={current} mode="date" display="inline" locale="pt-BR" maximumDate={maximumDate} accentColor={colors.terra} onChange={(_, d) => apply(d)} />
      )}
    </View>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ false: colors.divider, true: colors.sage }}
      thumbColor={colors.white}
      ios_backgroundColor={colors.divider}
    />
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  );
}

/* ---------- Superfícies ---------- */

export function Card({ children, tone = 'paper', style }: { children: ReactNode; tone?: 'paper' | 'sand' | 'outline' | 'terraSoft' | 'sageSoft'; style?: StyleProp<ViewStyle> }) {
  const bg = tone === 'sand' ? colors.sand : tone === 'terraSoft' ? colors.terraSoft : tone === 'sageSoft' ? colors.sageSoft : tone === 'outline' ? 'transparent' : colors.paper;
  return <View style={[{ backgroundColor: bg, borderRadius: 24, padding: 20 }, tone === 'outline' && { borderWidth: 1, borderColor: colors.divider }, style]}>{children}</View>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'published' | 'draft' | 'neutral' | 'terra' }) {
  const map = {
    published: { bg: colors.sageSoft, fg: colors.sageText },
    draft: { bg: colors.paper, fg: colors.terraText },
    neutral: { bg: colors.divider, fg: colors.ink },
    terra: { bg: colors.terra, fg: colors.white },
  }[tone];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: map.bg, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 3 }}>
      <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: map.fg }}>{children}</Text>
    </View>
  );
}

export function Chip({ children, active, onPress, dashed }: { children: ReactNode; active?: boolean; onPress: () => void; dashed?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={[
        styles.chip,
        active ? { backgroundColor: colors.sand, borderColor: colors.sand } : { borderColor: colors.divider },
        dashed && { borderStyle: 'dashed' },
      ]}
    >
      <Text style={{ fontFamily: active ? fonts.bold : fonts.semibold, fontSize: 14, color: active ? colors.ink : dashed ? colors.sageText : colors.muted }}>{children}</Text>
    </Pressable>
  );
}

export function ProgressBar({ value, max, track = colors.divider, height = 8 }: { value: number; max: number; track?: string; height?: number }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={{ height, borderRadius: height, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: height, backgroundColor: pct >= 90 ? colors.terraText : colors.terra }} />
    </View>
  );
}

export function Avatar({ name, src, size = 40 }: { name?: string | null; src?: string | null; size?: number }) {
  const initials = (name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('');
  if (src) return <Image source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.terra, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.display, fontSize: size * 0.4, color: colors.white }}>{initials}</Text>
    </View>
  );
}

/** Capa de álbum: foto ou a cor do tema com o ícone do livro. */
export function AlbumCover({ src, theme, style }: { src?: string | null; theme?: string | null; style?: StyleProp<ViewStyle> }) {
  if (src) return <Image source={{ uri: src }} style={[{ backgroundColor: colors.sand }, style as object]} contentFit="cover" transition={150} />;
  const swatch = themeSwatch(theme);
  const bg = swatch === '#FFF9F0' ? '#E2D0B2' : swatch;
  const dark = bg === '#2A2A28';
  return (
    <View style={[{ backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name="menu-book" size={28} color={dark ? 'rgba(255,249,240,0.5)' : 'rgba(32,30,29,0.25)'} />
    </View>
  );
}

export function Loader({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 40 }}>
      <ActivityIndicator color={colors.terra} size="large" />
      {label ? <Body muted>{label}</Body> : null}
    </View>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.divider, borderRadius: radius.card, backgroundColor: colors.paper, padding: 28, alignItems: 'center', gap: 6 }}>
      <Title size={20} style={{ textAlign: 'center' }}>
        {title}
      </Title>
      {text ? (
        <Body muted style={{ textAlign: 'center' }}>
          {text}
        </Body>
      ) : null}
      {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
    </View>
  );
}

/** Tela rolável com o fundo creme e respiro para a barra de abas. */
export function Screen({ children, refreshControl, padded = true, bg = colors.cream }: { children: ReactNode; refreshControl?: ComponentProps<typeof ScrollView>['refreshControl']; padded?: boolean; bg?: string }) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: bg }}
      contentContainerStyle={[padded && { padding: 16, paddingBottom: 48 }, { gap: 16 }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
      contentInsetAdjustmentBehavior="automatic"
    >
      {children}
    </ScrollView>
  );
}

/* ---------- Painel inferior (equivale ao Modal da web) ---------- */

export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={onClose} accessibilityLabel="Fechar" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.grabber} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 20 }}>
            <View style={{ flex: 1 }}>
              <Title size={24}>{title}</Title>
              {description ? <Body muted>{description}</Body> : null}
            </View>
            <IconButton name="close" label="Fechar" onPress={onClose} />
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 10 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Confirmação de ação destrutiva; com confirmText exige digitar a palavra (ex.: EXCLUIR). */
export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  confirmText,
  loading,
  danger = true,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmText?: string;
  loading?: boolean;
  danger?: boolean;
}) {
  const [typed, setTyped] = useState('');
  const ok = !confirmText || typed.trim().toUpperCase() === confirmText;
  return (
    <Sheet
      open={open}
      onClose={() => {
        setTyped('');
        onClose();
      }}
      title={title}
      footer={
        <>
          <Button variant={danger ? 'danger' : 'primary'} onPress={onConfirm} loading={loading} disabled={!ok} fullWidth>
            {confirmLabel}
          </Button>
          <Button variant="outline" onPress={onClose} fullWidth>
            Cancelar
          </Button>
        </>
      }
    >
      <Body>{message}</Body>
      {confirmText ? (
        <Field label={`Digite ${confirmText} para confirmar`}>
          <Input value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} placeholder={confirmText} />
        </Field>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.pill, borderWidth: 1.5 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 14, color: colors.muted },
  hint: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  error: { fontFamily: fonts.semibold, fontSize: 14, color: colors.terraText },
  input: {
    minHeight: 52,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.paper,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
  eye: { position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center' },
  chip: { height: 40, borderRadius: radius.pill, borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  sheet: { backgroundColor: colors.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%', paddingTop: 8 },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.divider, marginBottom: 10 },
});
