/** Tela de leitura do livro: cabeçalho (voltar, título, compartilhar, curtir) e páginas deslizando uma a uma. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import PagerView from 'react-native-pager-view';
import * as SecureStore from 'expo-secure-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BookAlbum, BookPageData } from '@shared/components/book/paginate';
import { BookPage, PAGE_RATIO } from './BookPage';
import { IconButton } from '../ui';
import { colors, fonts } from '@/theme';

export function BookScreen({
  album,
  pages,
  likeKey,
  onBack,
  onShare,
  banner,
}: {
  album: BookAlbum;
  pages: BookPageData[];
  likeKey: string;
  onBack?: () => void;
  onShare: () => void;
  banner?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState(false);
  const pager = useRef<PagerView>(null);
  const key = likeKey.replace(/[^A-Za-z0-9._-]/g, '_');

  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then(v => setLiked(v === '1'))
      .catch(() => {});
  }, [key]);

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    SecureStore.setItemAsync(key, next ? '1' : '0').catch(() => {});
  };

  // A página cabe na largura e na altura disponíveis (cabeçalho, rodapé e aviso)
  const available = height - insets.top - insets.bottom - 64 - 70 - (banner ? 110 : 0);
  const pageWidth = Math.min(width - 32, available * PAGE_RATIO);
  const go = (i: number) => pager.current?.setPage(Math.max(0, Math.min(pages.length - 1, i)));

  return (
    <View style={{ flex: 1, backgroundColor: colors.book, paddingTop: insets.top }}>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4 }}>
        {onBack ? <IconButton name="arrow-back" label="Voltar" onPress={onBack} /> : <View style={{ width: 40 }} />}
        <Text numberOfLines={1} style={{ flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 17, color: colors.ink }}>
          {album.title}
        </Text>
        <IconButton name="ios-share" label="Compartilhar" onPress={onShare} />
        <IconButton name={liked ? 'favorite' : 'favorite-border'} label={liked ? 'Descurtir álbum' : 'Curtir álbum'} onPress={toggleLike} color={colors.terra} />
      </View>

      {banner}

      <PagerView ref={pager} style={{ flex: 1 }} initialPage={0} onPageSelected={e => setIndex(e.nativeEvent.position)}>
        {pages.map((page, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ borderRadius: 6, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 }}>
              <BookPage page={page} album={album} width={pageWidth} pageNumber={i + 1} />
            </View>
          </View>
        ))}
      </PagerView>

      <View style={{ height: 70 + insets.bottom, paddingBottom: insets.bottom, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <IconButton name="chevron-left" label="Página anterior" onPress={() => go(index - 1)} color={index === 0 ? colors.divider : colors.ink} />
          <Text style={{ fontFamily: fonts.regular, fontSize: 14, color: colors.muted, minWidth: 120, textAlign: 'center' }} accessibilityLiveRegion="polite">
            Página {index + 1} de {pages.length}
          </Text>
          <IconButton name="chevron-right" label="Próxima página" onPress={() => go(index + 1)} color={index >= pages.length - 1 ? colors.divider : colors.ink} />
        </View>
        <Progress count={pages.length} active={index} onSelect={go} />
      </View>
    </View>
  );
}

function Progress({ count, active, onSelect }: { count: number; active: number; onSelect: (i: number) => void }) {
  if (count <= 1) return null;
  if (count > 14) {
    return (
      <View style={{ width: 192, height: 6, borderRadius: 3, backgroundColor: colors.divider, overflow: 'hidden' }}>
        <View style={{ width: `${((active + 1) / count) * 100}%`, height: '100%', backgroundColor: colors.terra }} />
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: count }, (_, i) => (
        <Pressable key={i} onPress={() => onSelect(i)} accessibilityLabel={i === 0 ? 'Ir para a capa' : `Ir para a página ${i + 1}`} hitSlop={6}>
          <View style={{ width: 18, height: 6, borderRadius: 3, backgroundColor: i === active ? colors.terra : colors.divider }} />
        </Pressable>
      ))}
    </View>
  );
}
