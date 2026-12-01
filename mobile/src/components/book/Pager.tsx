/** Páginas deslizantes no celular (react-native-pager-view). Na web, o Metro usa Pager.web.tsx. */
import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import PagerView from 'react-native-pager-view';

export interface PagerHandle {
  setPage: (index: number) => void;
}

export interface PagerProps {
  children: ReactNode[];
  onPageSelected: (index: number) => void;
  style?: StyleProp<ViewStyle>;
}

export const Pager = forwardRef<PagerHandle, PagerProps>(function Pager({ children, onPageSelected, style }, ref) {
  const pager = useRef<PagerView>(null);
  useImperativeHandle(ref, () => ({ setPage: i => pager.current?.setPage(i) }), []);
  return (
    <PagerView ref={pager} style={style} initialPage={0} onPageSelected={e => onPageSelected(e.nativeEvent.position)}>
      {children}
    </PagerView>
  );
});
