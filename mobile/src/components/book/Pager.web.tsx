/** Versão web das páginas deslizantes: rolagem horizontal com encaixe por página. */
import { forwardRef, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance, type StyleProp, type ViewStyle } from 'react-native';

export interface PagerHandle {
  setPage: (index: number) => void;
}

export interface PagerProps {
  children: ReactNode[];
  onPageSelected: (index: number) => void;
  style?: StyleProp<ViewStyle>;
}

export const Pager = forwardRef<PagerHandle, PagerProps>(function Pager({ children, onPageSelected, style }, ref) {
  const scroll = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const current = useRef(0);

  useImperativeHandle(ref, () => ({ setPage: i => scroll.current?.scrollTo({ x: i * width, animated: true }) }), [width]);

  return (
    <View style={style} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={e => {
          if (!width) return;
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          if (i !== current.current) {
            current.current = i;
            onPageSelected(i);
          }
        }}
      >
        {children.map((child, i) => (
          <View key={i} style={{ width, height: '100%' }}>
            {child}
          </View>
        ))}
      </ScrollView>
    </View>
  );
});
