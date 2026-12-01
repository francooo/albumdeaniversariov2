import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/theme';

type ToastType = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
  duration: number;
  action?: { label: string; onPress: () => void };
}

interface ToastApi {
  success: (message: string) => void;
  error: (message: string, opts?: { action?: ToastItem['action'] }) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const insets = useSafeAreaInsets();

  const remove = useCallback((id: number) => setItems(list => list.filter(t => t.id !== id)), []);
  const show = useCallback((message: string, type: ToastType, duration = 3500, action?: ToastItem['action']) => {
    const id = nextId.current++;
    setItems(list => [...list.slice(-2), { id, message, type, duration, action }]);
  }, []);

  const api = useMemo<ToastApi>(
    () => ({
      success: m => show(m, 'success'),
      error: (m, opts) => show(m, 'error', opts?.action ? 7000 : 5000, opts?.action),
      info: m => show(m, 'info'),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View pointerEvents="box-none" style={[styles.container, { bottom: insets.bottom + 72 }]}>
        {items.map(t => (
          <ToastView key={t.id} item={t} onClose={() => remove(t.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, item.duration);
    return () => clearTimeout(t);
  }, [item.duration, onClose]);
  const bg = item.type === 'error' ? colors.terraSoft : item.type === 'success' ? colors.sageSoft : colors.paper;
  const fg = item.type === 'error' ? colors.terraText : item.type === 'success' ? colors.sageText : colors.ink;
  return (
    <Pressable onPress={onClose} accessibilityRole="alert" style={[styles.toast, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color: fg }]}>{item.message}</Text>
      {item.action && (
        <Pressable
          onPress={() => {
            item.action!.onPress();
            onClose();
          }}
          hitSlop={8}
        >
          <Text style={[styles.action, { color: fg }]}>{item.action.label}</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { position: 'absolute', left: 16, right: 16, gap: 8 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  text: { flex: 1, fontFamily: fonts.semibold, fontSize: 15 },
  action: { fontFamily: fonts.bold, fontSize: 15, textDecorationLine: 'underline' },
});

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
